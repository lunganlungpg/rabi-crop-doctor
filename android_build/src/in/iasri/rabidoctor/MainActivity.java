package in.iasri.rabidoctor;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.ExifInterface;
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
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

public class MainActivity extends Activity {

    private static final int REQ_CAMERA_PERM = 1001;
    private static final int REQ_CAMERA_CAPTURE = 1002;
    private static final int REQ_GALLERY_PICK = 1003;
    private static final int REQ_FILE_CHOOSER = 1004;
    private static final int REQ_LOCATION_PERM = 1005;

    private WebView webView;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> filePathCallback;

    private CameraManager cameraManager;
    private String torchCameraId;
    private boolean isTorchOn = false;
    private CameraManager.TorchCallback torchCallback;
    private int lastInsetTopPx = 0;
    private int lastInsetBottomPx = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        configureWindowChrome();

        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            rootView.setOnApplyWindowInsetsListener((v, insets) -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    android.graphics.Insets sysBars = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    );
                    lastInsetTopPx = sysBars.top;
                    lastInsetBottomPx = sysBars.bottom;
                } else {
                    lastInsetTopPx = insets.getSystemWindowInsetTop();
                    lastInsetBottomPx = insets.getSystemWindowInsetBottom();
                }
                applySafeAreaInsetsToJs();
                return insets;
            });
            rootView.requestApplyInsets();
        }

        webView = findViewById(R.id.webview);
        progressBar = findViewById(R.id.progressBar);

        webView.setBackgroundColor(Color.parseColor("#F4F7F4"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setAlpha(0f);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new WebAppInterface(this), "AndroidBridge");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                } else {
                    progressBar.setVisibility(View.GONE);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent galleryIntent = new Intent(Intent.ACTION_GET_CONTENT);
                    galleryIntent.addCategory(Intent.CATEGORY_OPENABLE);
                    galleryIntent.setType("image/*");
                    startActivityForResult(Intent.createChooser(galleryIntent, "Select Leaf Image"), REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file:///android_asset/")) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                applySafeAreaInsetsToJs();
                notifyTorchStateToJs();
                if (webView != null && webView.getAlpha() < 1f) {
                    webView.animate().alpha(1f).setDuration(240).start();
                }
            }
        });

        initTorchSupport();
        webView.loadUrl("file:///android_asset/index.html");
    }

    private void configureWindowChrome() {
        Window window = getWindow();
        if (window == null) return;
        View decor = window.getDecorView();
        if (decor == null) return;
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            decor.post(() -> {
                WindowInsetsController controller = window.getInsetsController();
                if (controller != null) {
                    // Dark emerald header -> light status bar icons; light bottom nav -> dark nav icons
                    controller.setSystemBarsAppearance(
                            WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                            WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                    );
                }
            });
        } else {
            window.setStatusBarColor(Color.parseColor("#0A3320"));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                window.setNavigationBarColor(Color.parseColor("#FFFFFF"));
                decor.setSystemUiVisibility(decor.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            }
        }
    }

    private void applySafeAreaInsetsToJs() {
        if (webView == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        final int topDp = Math.round(lastInsetTopPx / density);
        final int bottomDp = Math.round(lastInsetBottomPx / density);
        final String js = "(function(){var r=document.documentElement.style;"
                + "r.setProperty('--safe-top','" + topDp + "px');"
                + "r.setProperty('--safe-bottom','" + bottomDp + "px');"
                + "})();";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private void initTorchSupport() {
        try {
            cameraManager = (CameraManager) getSystemService(Context.CAMERA_SERVICE);
            if (cameraManager == null) return;
            String fallbackFlashId = null;
            for (String id : cameraManager.getCameraIdList()) {
                CameraCharacteristics chars = cameraManager.getCameraCharacteristics(id);
                Boolean hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (Boolean.TRUE.equals(hasFlash)) {
                    Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
                    if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                        torchCameraId = id;
                        break;
                    }
                    if (fallbackFlashId == null) {
                        fallbackFlashId = id;
                    }
                }
            }
            if (torchCameraId == null) {
                torchCameraId = fallbackFlashId;
            }
            if (torchCameraId != null) {
                torchCallback = new CameraManager.TorchCallback() {
                    @Override
                    public void onTorchModeChanged(String cameraId, boolean enabled) {
                        if (cameraId != null && cameraId.equals(torchCameraId)) {
                            isTorchOn = enabled;
                            notifyTorchStateToJs();
                        }
                    }

                    @Override
                    public void onTorchModeUnavailable(String cameraId) {
                        if (cameraId != null && cameraId.equals(torchCameraId)) {
                            isTorchOn = false;
                            notifyTorchStateToJs();
                        }
                    }
                };
                cameraManager.registerTorchCallback(torchCallback, new Handler(Looper.getMainLooper()));
            }
        } catch (Exception ignored) {
            torchCameraId = null;
            isTorchOn = false;
        }
    }

    private boolean setTorchInternal(boolean enabled, boolean showErrorToast) {
        if (cameraManager == null || torchCameraId == null) {
            isTorchOn = false;
            notifyTorchStateToJs();
            if (showErrorToast) {
                Toast.makeText(this, "Camera flashlight is not available on this device.", Toast.LENGTH_SHORT).show();
            }
            return false;
        }
        try {
            cameraManager.setTorchMode(torchCameraId, enabled);
            isTorchOn = enabled;
            notifyTorchStateToJs();
            return true;
        } catch (Exception e) {
            isTorchOn = false;
            notifyTorchStateToJs();
            if (showErrorToast) {
                Toast.makeText(this, "Unable to toggle flashlight: " + e.getMessage(), Toast.LENGTH_SHORT).show();
            }
            return false;
        }
    }

    private void notifyTorchStateToJs() {
        final boolean available = (cameraManager != null && torchCameraId != null);
        final boolean enabled = available && isTorchOn;
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                        "if(window.onNativeTorchStateChanged){window.onNativeTorchStateChanged("
                                + enabled + "," + available + ");}",
                        null
                );
            }
        });
    }

    private void launchCameraInternal() {
        try {
            if (isTorchOn) {
                setTorchInternal(false, false);
            }
            File outFile = CameraFileProvider.getCaptureFile(this);
            if (outFile.exists()) {
                outFile.delete();
            }
            Uri photoUri = CameraFileProvider.getCaptureUri();
            Intent camIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            camIntent.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            camIntent.setClipData(ClipData.newRawUri("leaf_capture", photoUri));
            camIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(camIntent, REQ_CAMERA_CAPTURE);
        } catch (Exception e) {
            Toast.makeText(this, "Camera launch failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void launchGalleryInternal() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                try {
                    Intent pickerIntent = new Intent(MediaStore.ACTION_PICK_IMAGES);
                    pickerIntent.setType("image/*");
                    startActivityForResult(pickerIntent, REQ_GALLERY_PICK);
                    return;
                } catch (Exception ignored) {
                    // Fall back to ACTION_GET_CONTENT on devices without the system Photo Picker
                }
            }
            Intent pickIntent = new Intent(Intent.ACTION_GET_CONTENT);
            pickIntent.addCategory(Intent.CATEGORY_OPENABLE);
            pickIntent.setType("image/*");
            startActivityForResult(Intent.createChooser(pickIntent, "Choose Leaf Photo"), REQ_GALLERY_PICK);
        } catch (Exception e) {
            Toast.makeText(this, "Gallery unavailable: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CAMERA_PERM) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchCameraInternal();
            } else {
                Toast.makeText(this, "Camera permission denied — please use Gallery photo picker.", Toast.LENGTH_LONG).show();
            }
        } else if (requestCode == REQ_LOCATION_PERM) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                fetchCoarseLocationInternal();
            } else {
                dispatchLocationToJs(Double.NaN, Double.NaN, "Location permission denied.");
            }
        }
    }

    private void fetchCoarseLocationInternal() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                dispatchLocationToJs(Double.NaN, Double.NaN, "Location permission required.");
                return;
            }
            final LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) {
                dispatchLocationToJs(Double.NaN, Double.NaN, "Location service unavailable.");
                return;
            }

            Location bestLast = null;
            List<String> providers = lm.getProviders(true);
            if (providers != null) {
                for (String provider : providers) {
                    try {
                        Location loc = lm.getLastKnownLocation(provider);
                        if (loc != null && (bestLast == null || loc.getTime() > bestLast.getTime())) {
                            bestLast = loc;
                        }
                    } catch (SecurityException ignored) {
                    }
                }
            }

            // Use fresh cached location (< 25 minutes old) immediately for snappy field UX
            long nowMs = System.currentTimeMillis();
            if (bestLast != null && (nowMs - bestLast.getTime()) < 25L * 60L * 1000L) {
                dispatchLocationToJs(bestLast.getLatitude(), bestLast.getLongitude(), "");
                return;
            }

            String activeProvider = null;
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                activeProvider = LocationManager.NETWORK_PROVIDER;
            } else if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                activeProvider = LocationManager.GPS_PROVIDER;
            } else if (lm.isProviderEnabled(LocationManager.PASSIVE_PROVIDER)) {
                activeProvider = LocationManager.PASSIVE_PROVIDER;
            }

            final Location fallbackLoc = bestLast;
            if (activeProvider == null) {
                if (fallbackLoc != null) {
                    dispatchLocationToJs(fallbackLoc.getLatitude(), fallbackLoc.getLongitude(), "");
                } else {
                    dispatchLocationToJs(Double.NaN, Double.NaN, "Location services are turned off.");
                }
                return;
            }

            final Handler mainHandler = new Handler(Looper.getMainLooper());
            final boolean[] settled = new boolean[]{false};

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                final CancellationSignal cancelSignal = new CancellationSignal();
                mainHandler.postDelayed(() -> {
                    if (!settled[0]) {
                        settled[0] = true;
                        cancelSignal.cancel();
                        if (fallbackLoc != null) {
                            dispatchLocationToJs(fallbackLoc.getLatitude(), fallbackLoc.getLongitude(), "");
                        } else {
                            dispatchLocationToJs(Double.NaN, Double.NaN, "Timed out waiting for location fix.");
                        }
                    }
                }, 9000);

                lm.getCurrentLocation(activeProvider, cancelSignal, getMainExecutor(), loc -> {
                    if (settled[0]) return;
                    settled[0] = true;
                    if (loc != null) {
                        dispatchLocationToJs(loc.getLatitude(), loc.getLongitude(), "");
                    } else if (fallbackLoc != null) {
                        dispatchLocationToJs(fallbackLoc.getLatitude(), fallbackLoc.getLongitude(), "");
                    } else {
                        dispatchLocationToJs(Double.NaN, Double.NaN, "Unable to determine device coordinates.");
                    }
                });
            } else {
                final LocationListener singleListener = new LocationListener() {
                    @Override
                    public void onLocationChanged(Location loc) {
                        if (settled[0]) return;
                        settled[0] = true;
                        try {
                            lm.removeUpdates(this);
                        } catch (Exception ignored) {
                        }
                        if (loc != null) {
                            dispatchLocationToJs(loc.getLatitude(), loc.getLongitude(), "");
                        } else if (fallbackLoc != null) {
                            dispatchLocationToJs(fallbackLoc.getLatitude(), fallbackLoc.getLongitude(), "");
                        } else {
                            dispatchLocationToJs(Double.NaN, Double.NaN, "Unable to determine device coordinates.");
                        }
                    }

                    @Override
                    public void onStatusChanged(String provider, int status, Bundle extras) {}

                    @Override
                    public void onProviderEnabled(String provider) {}

                    @Override
                    public void onProviderDisabled(String provider) {}
                };

                lm.requestSingleUpdate(activeProvider, singleListener, Looper.getMainLooper());
                mainHandler.postDelayed(() -> {
                    if (!settled[0]) {
                        settled[0] = true;
                        try {
                            lm.removeUpdates(singleListener);
                        } catch (Exception ignored) {
                        }
                        if (fallbackLoc != null) {
                            dispatchLocationToJs(fallbackLoc.getLatitude(), fallbackLoc.getLongitude(), "");
                        } else {
                            dispatchLocationToJs(Double.NaN, Double.NaN, "Timed out waiting for location fix.");
                        }
                    }
                }, 9000);
            }
        } catch (Exception e) {
            String err = e.getMessage() != null ? e.getMessage() : "Location lookup failed.";
            dispatchLocationToJs(Double.NaN, Double.NaN, err);
        }
    }

    private void dispatchLocationToJs(final double lat, final double lon, final String errorMsg) {
        final String latArg = Double.isFinite(lat) ? String.format(Locale.US, "%.6f", lat) : "null";
        final String lonArg = Double.isFinite(lon) ? String.format(Locale.US, "%.6f", lon) : "null";
        final String js = "if(window.onNativeLocationReceived){window.onNativeLocationReceived("
                + latArg + "," + lonArg + ","
                + JSONObject.quote(errorMsg != null ? errorMsg : "") + ");}";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }

        if (resultCode != RESULT_OK) {
            return;
        }

        if (requestCode == REQ_CAMERA_CAPTURE) {
            File file = CameraFileProvider.getCaptureFile(this);
            if (file.exists() && file.length() > 0) {
                dispatchResizedBitmapToJs(Uri.fromFile(file), file.getAbsolutePath());
            } else if (data != null && data.getExtras() != null && data.getExtras().get("data") instanceof Bitmap) {
                sendBitmapToJs((Bitmap) data.getExtras().get("data"));
            }
        } else if (requestCode == REQ_GALLERY_PICK && data != null && data.getData() != null) {
            dispatchResizedBitmapToJs(data.getData(), null);
        }
    }

    private void dispatchResizedBitmapToJs(final Uri uri, final String filePath) {
        new Thread(() -> {
            try {
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                try (InputStream is = getContentResolver().openInputStream(uri)) {
                    BitmapFactory.decodeStream(is, null, bounds);
                }

                int maxDim = Math.max(bounds.outWidth, bounds.outHeight);
                int sample = 1;
                while (maxDim / sample > 1024) {
                    sample *= 2;
                }

                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inSampleSize = sample;
                Bitmap bmp;
                try (InputStream is = getContentResolver().openInputStream(uri)) {
                    bmp = BitmapFactory.decodeStream(is, null, opts);
                }
                if (bmp == null) return;

                int rot = readExifRotation(uri, filePath);
                if (rot != 0) {
                    Matrix m = new Matrix();
                    m.postRotate(rot);
                    Bitmap rotated = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
                    if (rotated != bmp) bmp.recycle();
                    bmp = rotated;
                }

                sendBitmapToJs(bmp);
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Error reading photo: " + e.getMessage(), Toast.LENGTH_SHORT).show());
            }
        }).start();
    }

    private int readExifRotation(Uri uri, String filePath) {
        try {
            ExifInterface exif = null;
            if (filePath != null) {
                exif = new ExifInterface(filePath);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                try (InputStream is = getContentResolver().openInputStream(uri)) {
                    if (is != null) exif = new ExifInterface(is);
                }
            }
            if (exif == null) return 0;
            int orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            if (orientation == ExifInterface.ORIENTATION_ROTATE_90) return 90;
            if (orientation == ExifInterface.ORIENTATION_ROTATE_180) return 180;
            if (orientation == ExifInterface.ORIENTATION_ROTATE_270) return 270;
        } catch (Exception ignored) {
        }
        return 0;
    }

    private void sendBitmapToJs(Bitmap bmp) {
        int w = bmp.getWidth();
        int h = bmp.getHeight();
        float scale = Math.min(1.0f, 896.0f / Math.max(w, h));
        Bitmap finalBmp = bmp;
        if (scale < 1.0f) {
            finalBmp = Bitmap.createScaledBitmap(bmp, Math.round(w * scale), Math.round(h * scale), true);
            if (finalBmp != bmp) bmp.recycle();
        }
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        finalBmp.compress(Bitmap.CompressFormat.JPEG, 90, baos);
        finalBmp.recycle();

        final String dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        runOnUiThread(() -> webView.evaluateJavascript("if(window.onNativeImageSelected){window.onNativeImageSelected('" + dataUrl + "');}", null));
    }

    public class WebAppInterface {
        Context mContext;

        WebAppInterface(Context c) {
            mContext = c;
        }

        @JavascriptInterface
        public void capturePhoto() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERM);
                } else {
                    launchCameraInternal();
                }
            });
        }

        @JavascriptInterface
        public void pickGalleryPhoto() {
            runOnUiThread(MainActivity.this::launchGalleryInternal);
        }

        @JavascriptInterface
        public void shareText(String title, String content) {
            runOnUiThread(() -> {
                try {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.putExtra(Intent.EXTRA_TITLE, title);
                    sendIntent.putExtra(Intent.EXTRA_TEXT, content);
                    sendIntent.setType("text/plain");
                    startActivity(Intent.createChooser(sendIntent, title));
                } catch (Exception e) {
                    Toast.makeText(mContext, "Share error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void copyText(String text) {
            runOnUiThread(() -> {
                try {
                    ClipboardManager clipboard = (ClipboardManager) mContext.getSystemService(Context.CLIPBOARD_SERVICE);
                    clipboard.setPrimaryClip(ClipData.newPlainText("Rabi Crop Report", text));
                    Toast.makeText(mContext, "Copied!", Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(mContext, "Copy failed", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void showToast(String message) {
            runOnUiThread(() -> Toast.makeText(mContext, message, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public void hapticTap() {
            runOnUiThread(() -> {
                if (webView != null) {
                    webView.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                }
            });
        }

        @JavascriptInterface
        public void saveFile(String filename, String content, String mimeType) {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
                        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                        Uri uri = mContext.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri != null) {
                            try (OutputStream os = mContext.getContentResolver().openOutputStream(uri)) {
                                if (os != null) {
                                    os.write(content.getBytes("UTF-8"));
                                    Toast.makeText(mContext, "Saved to Downloads: " + filename, Toast.LENGTH_LONG).show();
                                    return;
                                }
                            }
                        }
                    }
                    File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!downloadsDir.exists()) downloadsDir.mkdirs();
                    File file = new File(downloadsDir, filename);
                    try (FileOutputStream fos = new FileOutputStream(file)) {
                        fos.write(content.getBytes("UTF-8"));
                    }
                    Toast.makeText(mContext, "Saved: " + file.getAbsolutePath(), Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(mContext, "Save failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void printDocument() {
            runOnUiThread(() -> {
                try {
                    PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter("Rabi_Field_Incidence_Report");
                    PrintAttributes attributes = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                            .build();
                    printManager.print("Rabi Field Incidence Report", printAdapter, attributes);
                } catch (Exception e) {
                    Toast.makeText(mContext, "Print error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public boolean hasFlashlight() {
            return cameraManager != null && torchCameraId != null;
        }

        @JavascriptInterface
        public boolean isTorchEnabled() {
            return isTorchOn;
        }

        @JavascriptInterface
        public void setTorchEnabled(final boolean enabled) {
            runOnUiThread(() -> setTorchInternal(enabled, true));
        }

        @JavascriptInterface
        public void toggleTorch() {
            runOnUiThread(() -> setTorchInternal(!isTorchOn, true));
        }

        @JavascriptInterface
        public void geminiHttpRequest(final String requestId, final String method, final String urlStr, final String bodyJson) {
            new Thread(() -> {
                if (urlStr == null || !urlStr.startsWith("https://generativelanguage.googleapis.com/")) {
                    dispatchGeminiResponse(requestId, 0, "", "Blocked non-Gemini API endpoint.");
                    return;
                }
                HttpsURLConnection conn = null;
                try {
                    URL url = new URL(urlStr);
                    conn = (HttpsURLConnection) url.openConnection();
                    String httpMethod = (method != null && method.equalsIgnoreCase("POST")) ? "POST" : "GET";
                    conn.setRequestMethod(httpMethod);
                    conn.setConnectTimeout(20000);
                    conn.setReadTimeout(60000);
                    conn.setRequestProperty("Accept", "application/json");
                    if ("POST".equals(httpMethod)) {
                        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                        conn.setDoOutput(true);
                        byte[] payload = (bodyJson != null ? bodyJson : "{}").getBytes(StandardCharsets.UTF_8);
                        conn.setFixedLengthStreamingMode(payload.length);
                        try (OutputStream os = conn.getOutputStream()) {
                            os.write(payload);
                        }
                    }

                    int status = conn.getResponseCode();
                    InputStream stream = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                    String responseBody = "";
                    if (stream != null) {
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = stream.read(buf)) != -1) {
                            baos.write(buf, 0, n);
                        }
                        stream.close();
                        responseBody = new String(baos.toByteArray(), StandardCharsets.UTF_8);
                    }
                    dispatchGeminiResponse(requestId, status, responseBody, "");
                } catch (Exception e) {
                    String err = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                    dispatchGeminiResponse(requestId, 0, "", err);
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                }
            }).start();
        }
        @JavascriptInterface
        public boolean hasLocationPermission() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestUserLocation() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION_PERM);
                } else {
                    fetchCoarseLocationInternal();
                }
            });
        }

        @JavascriptInterface
        public void fetchLocalWeather(final String requestId, final double lat, final double lon) {
            new Thread(() -> {
                if (!Double.isFinite(lat) || !Double.isFinite(lon)
                        || lat < -90.0 || lat > 90.0 || lon < -180.0 || lon > 180.0) {
                    dispatchWeatherResponse(requestId, 0, "", "Invalid coordinates.");
                    return;
                }
                HttpsURLConnection conn = null;
                try {
                    String urlStr = String.format(
                            Locale.US,
                            "https://api.open-meteo.com/v1/forecast?latitude=%.5f&longitude=%.5f"
                                    + "&current=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,rain,cloud_cover,wind_speed_10m,weather_code"
                                    + "&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability"
                                    + "&forecast_days=1&timezone=auto",
                            lat,
                            lon
                    );
                    URL url = new URL(urlStr);
                    conn = (HttpsURLConnection) url.openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(20000);
                    conn.setRequestProperty("Accept", "application/json");

                    int status = conn.getResponseCode();
                    InputStream stream = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                    String responseBody = "";
                    if (stream != null) {
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = stream.read(buf)) != -1) {
                            baos.write(buf, 0, n);
                        }
                        stream.close();
                        responseBody = new String(baos.toByteArray(), StandardCharsets.UTF_8);
                    }
                    dispatchWeatherResponse(requestId, status, responseBody, "");
                } catch (Exception e) {
                    String err = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                    dispatchWeatherResponse(requestId, 0, "", err);
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                }
            }).start();
        }
    }

    private void dispatchWeatherResponse(final String requestId, final int status, final String bodyText, final String errorMsg) {
        final String b64Body = Base64.encodeToString(
                (bodyText != null ? bodyText : "").getBytes(StandardCharsets.UTF_8),
                Base64.NO_WRAP
        );
        final String js = "if(window.__onNativeWeatherResponse){window.__onNativeWeatherResponse("
                + JSONObject.quote(requestId != null ? requestId : "") + ","
                + status + ","
                + JSONObject.quote(b64Body) + ","
                + JSONObject.quote(errorMsg != null ? errorMsg : "") + ");}";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private void dispatchGeminiResponse(final String requestId, final int status, final String bodyText, final String errorMsg) {
        final String b64Body = Base64.encodeToString(
                (bodyText != null ? bodyText : "").getBytes(StandardCharsets.UTF_8),
                Base64.NO_WRAP
        );
        final String js = "if(window.__onNativeGeminiResponse){window.__onNativeGeminiResponse("
                + JSONObject.quote(requestId != null ? requestId : "") + ","
                + status + ","
                + JSONObject.quote(b64Body) + ","
                + JSONObject.quote(errorMsg != null ? errorMsg : "") + ");}";
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    @Override
    protected void onDestroy() {
        if (isTorchOn) {
            setTorchInternal(false, false);
        }
        if (cameraManager != null && torchCallback != null) {
            try {
                cameraManager.unregisterTorchCallback(torchCallback);
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
