package id.go.manado.dinaspangan;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends BridgeActivity {
    private static final int REQ_CODE_LOCATION = 7401;
    private static final int REQ_CODE_CAMERA = 7402;

    private WebView activePrintWebView;
    private String pendingLocationCallbackId;
    private String pendingCameraCallbackId;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            webView.addJavascriptInterface(new SipatokaanNativeBridge(), "SipatokaanAndroid");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CODE_LOCATION && pendingLocationCallbackId != null) {
            String callbackId = pendingLocationCallbackId;
            pendingLocationCallbackId = null;
            boolean granted = false;
            for (int result : grantResults) {
                if (result == PackageManager.PERMISSION_GRANTED) {
                    granted = true;
                    break;
                }
            }
            if (granted) {
                fetchNativeLocation(callbackId);
            } else {
                sendLocationResult(callbackId, false, 0, 0, 0,
                        "Izin lokasi ditolak. Aktifkan izin Lokasi untuk SIPATOKAAN di Pengaturan HP.");
            }
        } else if (requestCode == REQ_CODE_CAMERA && pendingCameraCallbackId != null) {
            String callbackId = pendingCameraCallbackId;
            pendingCameraCallbackId = null;
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            sendCameraPermissionResult(callbackId, granted, granted ? "" : "Izin kamera ditolak. Aktifkan izin Kamera di Pengaturan HP.");
        }
    }

    private void sendCameraPermissionResult(final String callbackId, final boolean granted, final String errorMessage) {
        runOnUiThread(() -> {
            try {
                if (this.bridge == null || this.bridge.getWebView() == null) return;
                JSONObject obj = new JSONObject();
                obj.put("callbackId", callbackId);
                obj.put("granted", granted);
                obj.put("error", errorMessage != null ? errorMessage : "");
                String js = "window.__sipatokaanCamCallback && window.__sipatokaanCamCallback(" + obj.toString() + ");";
                this.bridge.getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    // // Modul: Pengambilan Koordinat GPS Native Android (Fused / GPS / Jaringan + Timeout Aman)
    @SuppressLint("MissingPermission")
    private void fetchNativeLocation(final String callbackId) {
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) {
                sendLocationResult(callbackId, false, 0, 0, 0, "Layanan lokasi Android tidak tersedia pada perangkat ini.");
                return;
            }

            boolean gpsEnabled = false;
            boolean netEnabled = false;
            boolean fusedEnabled = false;
            try { gpsEnabled = lm.isProviderEnabled(LocationManager.GPS_PROVIDER); } catch (Exception ignored) {}
            try { netEnabled = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER); } catch (Exception ignored) {}
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                try { fusedEnabled = lm.isProviderEnabled(LocationManager.FUSED_PROVIDER); } catch (Exception ignored) {}
            }

            if (!gpsEnabled && !netEnabled && !fusedEnabled) {
                sendLocationResult(callbackId, false, 0, 0, 0,
                        "GPS HP sedang nonaktif. Hidupkan Lokasi (GPS) di bilah atas HP lalu coba lagi.");
                return;
            }

            // 1. Cek lokasi terakhir yang masih sangat segar (< 90 detik & akurasi <= 150m)
            Location bestLast = ambilLokasiTerakhirTerbaik(lm);
            long skrgMs = System.currentTimeMillis();
            if (bestLast != null && (skrgMs - bestLast.getTime()) <= 90_000L && bestLast.getAccuracy() <= 150f) {
                sendLocationResult(callbackId, true, bestLast.getLatitude(), bestLast.getLongitude(), bestLast.getAccuracy(), "");
                return;
            }

            final AtomicBoolean selesai = new AtomicBoolean(false);
            final Handler handler = new Handler(Looper.getMainLooper());
            final List<CancellationSignal> signals = new ArrayList<>();
            final List<LocationListener> listeners = new ArrayList<>();

            final Runnable bersihkan = () -> {
                for (CancellationSignal sig : signals) {
                    try { sig.cancel(); } catch (Exception ignored) {}
                }
                for (LocationListener lis : listeners) {
                    try { lm.removeUpdates(lis); } catch (Exception ignored) {}
                }
            };

            final Runnable kirimFallbackAtauGagal = () -> {
                if (!selesai.compareAndSet(false, true)) return;
                bersihkan.run();
                Location cadangan = ambilLokasiTerakhirTerbaik(lm);
                if (cadangan != null) {
                    sendLocationResult(callbackId, true, cadangan.getLatitude(), cadangan.getLongitude(), cadangan.getAccuracy(), "");
                } else {
                    sendLocationResult(callbackId, false, 0, 0, 0,
                            "Sinyal GPS belum terkunci. Pastikan GPS aktif dan coba di dekat area terbuka.");
                }
            };

            handler.postDelayed(kirimFallbackAtauGagal, 11_000L);

            List<String> providers = new ArrayList<>();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && fusedEnabled) {
                providers.add(LocationManager.FUSED_PROVIDER);
            }
            if (gpsEnabled) providers.add(LocationManager.GPS_PROVIDER);
            if (netEnabled) providers.add(LocationManager.NETWORK_PROVIDER);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                for (String prov : providers) {
                    try {
                        CancellationSignal sig = new CancellationSignal();
                        signals.add(sig);
                        lm.getCurrentLocation(prov, sig, getMainExecutor(), loc -> {
                            if (loc != null && selesai.compareAndSet(false, true)) {
                                handler.removeCallbacks(kirimFallbackAtauGagal);
                                bersihkan.run();
                                sendLocationResult(callbackId, true, loc.getLatitude(), loc.getLongitude(), loc.getAccuracy(), "");
                            }
                        });
                    } catch (Exception ignored) {}
                }
            } else {
                for (String prov : providers) {
                    try {
                        LocationListener lis = new LocationListener() {
                            @Override
                            public void onLocationChanged(@NonNull Location loc) {
                                if (selesai.compareAndSet(false, true)) {
                                    handler.removeCallbacks(kirimFallbackAtauGagal);
                                    bersihkan.run();
                                    sendLocationResult(callbackId, true, loc.getLatitude(), loc.getLongitude(), loc.getAccuracy(), "");
                                }
                            }
                            @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
                            @Override public void onProviderEnabled(@NonNull String provider) {}
                            @Override public void onProviderDisabled(@NonNull String provider) {}
                        };
                        listeners.add(lis);
                        lm.requestLocationUpdates(prov, 0L, 0f, lis, Looper.getMainLooper());
                    } catch (Exception ignored) {}
                }
            }
        } catch (Exception e) {
            sendLocationResult(callbackId, false, 0, 0, 0, "Gagal mengakses GPS perangkat: " + e.getMessage());
        }
    }

    @SuppressLint("MissingPermission")
    private Location ambilLokasiTerakhirTerbaik(LocationManager lm) {
        Location terbaik = null;
        List<String> semua = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            semua.add(LocationManager.FUSED_PROVIDER);
        }
        semua.add(LocationManager.GPS_PROVIDER);
        semua.add(LocationManager.NETWORK_PROVIDER);
        semua.add(LocationManager.PASSIVE_PROVIDER);

        for (String p : semua) {
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l == null) continue;
                if (terbaik == null || l.getTime() > terbaik.getTime()) {
                    terbaik = l;
                }
            } catch (Exception ignored) {}
        }
        return terbaik;
    }

    private void sendLocationResult(final String callbackId, final boolean ok, final double lat, final double lng, final float accuracy, final String errorMessage) {
        runOnUiThread(() -> {
            try {
                if (this.bridge == null || this.bridge.getWebView() == null) return;
                JSONObject obj = new JSONObject();
                obj.put("callbackId", callbackId);
                obj.put("ok", ok);
                obj.put("latitude", lat);
                obj.put("longitude", lng);
                obj.put("accuracy", accuracy);
                obj.put("error", errorMessage != null ? errorMessage : "");
                String js = "window.__sipatokaanGpsCallback && window.__sipatokaanGpsCallback(" + obj.toString() + ");";
                this.bridge.getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private class SipatokaanNativeBridge {
        @JavascriptInterface
        public boolean isNativeReady() {
            return true;
        }

        @JavascriptInterface
        public void requestCameraPermission(final String callbackId) {
            runOnUiThread(() -> {
                boolean camGranted = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                        == PackageManager.PERMISSION_GRANTED;
                if (camGranted) {
                    sendCameraPermissionResult(callbackId, true, "");
                } else {
                    pendingCameraCallbackId = callbackId;
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{ Manifest.permission.CAMERA },
                            REQ_CODE_CAMERA
                    );
                }
            });
        }

        @JavascriptInterface
        public void requestLocation(final String callbackId) {
            runOnUiThread(() -> {
                boolean fineGranted = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED;
                boolean coarseGranted = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_COARSE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED;

                if (fineGranted || coarseGranted) {
                    fetchNativeLocation(callbackId);
                } else {
                    pendingLocationCallbackId = callbackId;
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION
                            },
                            REQ_CODE_LOCATION
                    );
                }
            });
        }

        @JavascriptInterface
        public void printHtml(final String jobName, final String htmlContent) {
            runOnUiThread(() -> {
                try {
                    String safeTitle = (jobName != null && !jobName.trim().isEmpty())
                        ? jobName.trim()
                        : "Laporan_SIPATOKAAN";

                    WebView printView = new WebView(MainActivity.this);
                    printView.getSettings().setJavaScriptEnabled(false);
                    printView.getSettings().setAllowFileAccess(true);
                    printView.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeTitle);
                                    PrintAttributes attrs = new PrintAttributes.Builder()
                                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                        .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                        .build();
                                    printManager.print(safeTitle, adapter, attrs);
                                } else {
                                    Toast.makeText(MainActivity.this, "Layanan cetak Android tidak tersedia.", Toast.LENGTH_LONG).show();
                                }
                            } catch (Exception ex) {
                                Toast.makeText(MainActivity.this, "Gagal membuka cetak PDF: " + ex.getMessage(), Toast.LENGTH_LONG).show();
                            }
                            activePrintWebView = null;
                        }
                    });
                    activePrintWebView = printView;
                    printView.loadDataWithBaseURL("https://localhost/", htmlContent, "text/html", "UTF-8", null);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Gagal menyiapkan dokumen cetak: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void saveAndShareFile(final String fileName, final String mimeType, final String base64Data) {
            runOnUiThread(() -> {
                try {
                    String safeName = (fileName != null && !fileName.trim().isEmpty())
                        ? fileName.replaceAll("[^a-zA-Z0-9._-]", "_")
                        : "Berkas_SIPATOKAAN.bin";
                    String safeMime = (mimeType != null && !mimeType.trim().isEmpty())
                        ? mimeType
                        : "application/octet-stream";

                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);

                    // 1. Simpan permanen ke folder Download/SIPATOKAAN (Android 10+ via MediaStore tanpa izin tambahan)
                    boolean tersimpanDownloads = false;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        try {
                            ContentValues values = new ContentValues();
                            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                            values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SIPATOKAAN");
                            Uri dlUri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                            if (dlUri != null) {
                                try (OutputStream os = getContentResolver().openOutputStream(dlUri)) {
                                    if (os != null) {
                                        os.write(bytes);
                                        os.flush();
                                        tersimpanDownloads = true;
                                    }
                                }
                            }
                        } catch (Exception ignored) {}
                    }

                    // 2. Simpan ke cache exports untuk Android Share / Buka langsung via FileProvider
                    File exportDir = new File(getCacheDir(), "exports");
                    if (!exportDir.exists()) exportDir.mkdirs();
                    File outFile = new File(exportDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }

                    if (tersimpanDownloads) {
                        Toast.makeText(
                            MainActivity.this,
                            "Tersimpan di Download/SIPATOKAAN/" + safeName,
                            Toast.LENGTH_LONG
                        ).show();
                    }

                    Uri contentUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                    );

                    Intent shareIntent = new Intent(Intent.ACTION_SEND);
                    shareIntent.setType(safeMime);
                    shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                    shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                    shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                    Intent chooser = Intent.createChooser(shareIntent, "Simpan atau Bagikan: " + safeName);
                    startActivity(chooser);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Gagal menyimpan berkas: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
