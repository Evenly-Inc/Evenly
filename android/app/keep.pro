# Only leave out code that is never used, mostly from Kotlin. Do not rename or rewrite anything, so error reports stay readable.
-dontobfuscate
-dontoptimize
-keepattributes *Annotation*
-keep class app.evenly.** { *; }
