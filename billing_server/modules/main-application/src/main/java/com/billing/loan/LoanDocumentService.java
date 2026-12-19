package com.billing.loan;

import com.billing.data.AppUser;
import com.billing.filters.AppContext;
import com.billing.loan.dto.LoanDocumentData;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class LoanDocumentService {

    private static final int MAX_FILES = 5;
    private static final long MAX_BYTES = 4L * 1024 * 1024;
    private static final Set<String> TYPES = Set.of(
            MediaType.IMAGE_JPEG_VALUE,
            MediaType.IMAGE_PNG_VALUE,
            "image/webp",
            MediaType.IMAGE_GIF_VALUE
    );

    private final JdbcTemplate jdbcTemplate;

    @Value("${ekasfin.upload.dir:}")
    private String uploadDir;

    @PostConstruct
    public void init() {
        UploadStore.configure(uploadDir);
        try {
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS loan_documents ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "loan_id INT NOT NULL, "
                            + "file_name VARCHAR(255) NOT NULL, "
                            + "stored_name VARCHAR(255) NOT NULL, "
                            + "content_type VARCHAR(80) DEFAULT NULL, "
                            + "file_size INT NOT NULL DEFAULT 0, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_loan_docs (loan_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            UploadStore.root();
        } catch (Exception ex) {
            log.warn("Could not ensure loan_documents: {}", ex.getMessage());
        }
    }

    public List<LoanDocumentData> list(long loanId) {
        requireLoan(loanId);
        return jdbcTemplate.query(
                "SELECT id, loan_id, file_name, content_type, file_size, created_at "
                        + "FROM loan_documents WHERE loan_id = ? ORDER BY id ASC",
                (rs, i) -> {
                    LoanDocumentData row = new LoanDocumentData();
                    row.setId(rs.getLong("id"));
                    row.setLoanId(rs.getLong("loan_id"));
                    row.setFileName(rs.getString("file_name"));
                    row.setContentType(rs.getString("content_type"));
                    row.setSize(rs.getLong("file_size"));
                    Date on = rs.getDate("created_at");
                    row.setUploadedOn(on == null ? LocalDate.now().toString() : on.toLocalDate().toString());
                    return row;
                },
                loanId
        );
    }

    @Transactional
    public List<LoanDocumentData> save(long loanId, MultipartFile[] files) {
        requireLoan(loanId);
        if (files == null || files.length == 0) {
            throw new RuntimeException("Choose images to upload");
        }
        int existing = count(loanId);
        int incoming = 0;
        for (MultipartFile file : files) {
            if (file != null && !file.isEmpty()) {
                incoming++;
            }
        }
        if (existing + incoming > MAX_FILES) {
            throw new RuntimeException("Maximum " + MAX_FILES + " images per loan");
        }
        Long uid = currentUserId();
        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) {
                continue;
            }
            if (file.getSize() > MAX_BYTES) {
                throw new RuntimeException("Each image must be under 4 MB after compress");
            }
            String type = normalizeType(file);
            String original = safeName(file.getOriginalFilename());
            String stored = UUID.randomUUID().toString().replace("-", "") + extension(original, type);
            Path dest = resolveStored(loanId, stored);
            try {
                Files.copy(file.getInputStream(), dest);
            } catch (Exception ex) {
                throw new RuntimeException("Could not save image");
            }
            jdbcTemplate.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                        "INSERT INTO loan_documents (loan_id, file_name, stored_name, content_type, file_size, uid) "
                                + "VALUES (?, ?, ?, ?, ?, ?)",
                        Statement.RETURN_GENERATED_KEYS
                );
                ps.setLong(1, loanId);
                ps.setString(2, original);
                ps.setString(3, stored);
                ps.setString(4, type);
                ps.setLong(5, file.getSize());
                if (uid == null) {
                    ps.setObject(6, null);
                } else {
                    ps.setLong(6, uid);
                }
                return ps;
            });
        }
        return list(loanId);
    }

    public Map<String, Object> file(long loanId, long docId) {
        requireLoan(loanId);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT stored_name, content_type, file_name FROM loan_documents WHERE id = ? AND loan_id = ?",
                docId,
                loanId
        );
        if (rows.isEmpty()) {
            throw new RuntimeException("Document not found");
        }
        String stored = String.valueOf(rows.get(0).get("stored_name"));
        Path path = resolveStored(loanId, stored);
        if (!Files.isRegularFile(path)) {
            throw new RuntimeException("Image file is missing on disk");
        }
        try {
            return Map.of(
                    "bytes", Files.readAllBytes(path),
                    "contentType", String.valueOf(rows.get(0).get("content_type") == null ? MediaType.IMAGE_JPEG_VALUE : rows.get(0).get("content_type")),
                    "fileName", String.valueOf(rows.get(0).get("file_name"))
            );
        } catch (Exception ex) {
            throw new RuntimeException("Could not read image");
        }
    }

    @Transactional
    public void delete(long loanId, long docId) {
        requireLoan(loanId);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT stored_name FROM loan_documents WHERE id = ? AND loan_id = ?",
                docId,
                loanId
        );
        if (rows.isEmpty()) {
            throw new RuntimeException("Document not found");
        }
        jdbcTemplate.update("DELETE FROM loan_documents WHERE id = ? AND loan_id = ?", docId, loanId);
        deleteQuiet(resolveStored(loanId, String.valueOf(rows.get(0).get("stored_name"))));
    }

    @Transactional
    public void deleteAll(long loanId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT stored_name FROM loan_documents WHERE loan_id = ?",
                loanId
        );
        jdbcTemplate.update("DELETE FROM loan_documents WHERE loan_id = ?", loanId);
        for (Map<String, Object> row : rows) {
            deleteQuiet(resolveStored(loanId, String.valueOf(row.get("stored_name"))));
        }
    }

    private int count(long loanId) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM loan_documents WHERE loan_id = ?",
                Integer.class,
                loanId
        );
        return n == null ? 0 : n;
    }

    private void requireLoan(long loanId) {
        Integer n = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM loans WHERE id = ?", Integer.class, loanId);
        if (n == null || n == 0) {
            throw new RuntimeException("Loan not found");
        }
    }

    private String normalizeType(MultipartFile file) {
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (TYPES.contains(type)) {
            return type;
        }
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        if (name.endsWith(".png")) {
            return MediaType.IMAGE_PNG_VALUE;
        }
        if (name.endsWith(".webp")) {
            return "image/webp";
        }
        if (name.endsWith(".gif")) {
            return MediaType.IMAGE_GIF_VALUE;
        }
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) {
            return MediaType.IMAGE_JPEG_VALUE;
        }
        throw new RuntimeException("Only image files are allowed");
    }

    private String extension(String name, String type) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png") || MediaType.IMAGE_PNG_VALUE.equals(type)) {
            return ".png";
        }
        if (lower.endsWith(".webp") || "image/webp".equals(type)) {
            return ".webp";
        }
        if (lower.endsWith(".gif") || MediaType.IMAGE_GIF_VALUE.equals(type)) {
            return ".gif";
        }
        return ".jpg";
    }

    private String safeName(String name) {
        String raw = name == null ? "photo.jpg" : name.replace("\\", "/");
        int slash = raw.lastIndexOf('/');
        if (slash >= 0) {
            raw = raw.substring(slash + 1);
        }
        raw = raw.replaceAll("[^a-zA-Z0-9._-]", "_");
        return raw.isBlank() ? "photo.jpg" : raw;
    }

    private Path resolveStored(long loanId, String stored) {
        Path dir = UploadStore.loanDir(loanId).toAbsolutePath().normalize();
        Path dest = dir.resolve(stored == null ? "" : stored).toAbsolutePath().normalize();
        if (!dest.startsWith(dir)) {
            throw new RuntimeException("Invalid document path");
        }
        return dest;
    }

    private void deleteQuiet(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (Exception ignored) {
            // keep DB delete even if file is already gone
        }
    }

    private Long currentUserId() {
        AppUser user = AppContext.get();
        return user == null ? null : user.getId();
    }
}
