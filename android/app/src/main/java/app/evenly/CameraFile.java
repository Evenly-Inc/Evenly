package app.evenly;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** One place where the camera app can put a photo. Other apps cannot reach it, except the camera app that Evenly just opened.
 *  Evenly does not put the photo in the gallery, and the file goes once the page has read it: a photo can be meant to open only once. */
public class CameraFile extends ContentProvider {
  static File file(Context c) { return new File(c.getCacheDir(), "camera.jpg"); }
  static Uri uri(Context c) { return Uri.parse("content://" + c.getPackageName() + ".camera/photo.jpg"); }
  static void clear(Context c) { file(c).delete(); }

  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { return "image/jpeg"; }
  // Always the same file, whatever the address says.
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.parseMode(mode)); }
  @Override public Cursor query(Uri u, String[] want, String where, String[] args, String order) {
    String[] names = want != null ? want : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }; Object[] row = new Object[names.length];
    for (int i = 0; i < names.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(names[i]) ? "photo.jpg" : OpenableColumns.SIZE.equals(names[i]) ? (Object) file(getContext()).length() : null;
    MatrixCursor c = new MatrixCursor(names, 1); c.addRow(row); return c;
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String where, String[] args) { return 0; }
  @Override public int update(Uri u, ContentValues v, String where, String[] args) { return 0; }
}
