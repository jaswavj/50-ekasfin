package com.billing.loan;

import lombok.extern.slf4j.Slf4j;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
public final class UploadStore {

    private static final AtomicReference<Path> ROOT = new AtomicReference<>();
    private static volatile String configuredDir;

    private UploadStore() {
    }

    public static void configure(String dir) {
        if (dir != null && !dir.isBlank()) {
            configuredDir = dir.trim();
            ROOT.set(null);
        }
    }

    public static Path root() {
        Path cached = ROOT.get();
        if (cached != null) {
            return cached;
        }
        Path resolved = resolve();
        try {
            Files.createDirectories(resolved);
        } catch (Exception ex) {
            log.warn("Could not create upload folder {}: {}", resolved, ex.getMessage());
        }
        ROOT.compareAndSet(null, resolved);
        log.info("Loan documents folder: {}", resolved.toAbsolutePath());
        return ROOT.get();
    }

    public static Path loanDir(long loanId) {
        Path dir = root().resolve("loans").resolve(String.valueOf(loanId));
        try {
            Files.createDirectories(dir);
        } catch (Exception ex) {
            throw new RuntimeException("Could not create document folder");
        }
        return dir;
    }

    private static Path resolve() {
        String env = firstNonBlank(
                configuredDir,
                System.getenv("EKASFIN_UPLOAD_DIR"),
                System.getProperty("ekasfin.upload.dir")
        );
        if (env != null) {
            return Path.of(env).toAbsolutePath().normalize();
        }
        String catalina = firstNonBlank(System.getProperty("catalina.base"), System.getProperty("catalina.home"));
        if (catalina != null) {
            Path underTomcat = Path.of(catalina).toAbsolutePath().normalize().resolve("ekasfin-uploads");
            if (ensureWritable(underTomcat)) {
                return underTomcat;
            }
            Path onC = Path.of("C:/ekasfin-uploads");
            if (ensureWritable(onC)) {
                log.warn("Tomcat folder not writable, using {}", onC);
                return onC;
            }
            return underTomcat;
        }
        Path dir = Path.of(System.getProperty("user.dir", ".")).toAbsolutePath().normalize();
        for (Path cursor = dir; cursor != null; cursor = cursor.getParent()) {
            if (Files.isDirectory(cursor.resolve("billing_client")) && Files.isDirectory(cursor.resolve("billing_server"))) {
                return cursor.resolve("ekasfin-uploads");
            }
        }
        Path parent = dir.getParent();
        return (parent == null ? dir : parent).resolve("ekasfin-uploads");
    }

    private static boolean ensureWritable(Path path) {
        try {
            Files.createDirectories(path);
            Path probe = path.resolve(".write-check");
            Files.writeString(probe, "ok");
            Files.deleteIfExists(probe);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private static String firstNonBlank(String... values) {
        if (values == null) {
            return null;
        }
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return null;
    }
}
