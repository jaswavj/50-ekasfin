package com.billing.loan;

import com.billing.data.AppUser;
import com.billing.filters.AppContext;
import com.billing.loan.dto.BorrowerData;
import com.billing.loan.dto.BorrowerLoanDetail;
import com.billing.loan.dto.BorrowerReportData;
import com.billing.loan.dto.CollectRequest;
import com.billing.loan.dto.CollectResult;
import com.billing.loan.dto.CollectionRow;
import com.billing.loan.dto.LoanDateReportData;
import com.billing.loan.dto.SaveLoanRequest;
import com.billing.loan.dto.SaveLoanResult;
import com.billing.loan.dto.TrackerLoanData;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class LoanService {

    private static final Set<String> TYPES = Set.of("daily", "weekly", "monthly");

    private final JdbcTemplate jdbcTemplate;

    @PostConstruct
    public void init() {
        try {
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS borrowers ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "name VARCHAR(255) NOT NULL, "
                            + "phone VARCHAR(32) NOT NULL, "
                            + "address TEXT, "
                            + "id_type VARCHAR(64) DEFAULT NULL, "
                            + "id_no VARCHAR(64) DEFAULT NULL, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_borrower_phone (phone), "
                            + "KEY idx_borrower_name (name)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS loans ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "borrower_id INT NOT NULL, "
                            + "borrower_name VARCHAR(255) NOT NULL, "
                            + "phone VARCHAR(32) NOT NULL, "
                            + "address TEXT, "
                            + "id_type VARCHAR(64) DEFAULT NULL, "
                            + "id_no VARCHAR(64) DEFAULT NULL, "
                            + "nominee_name VARCHAR(255) DEFAULT NULL, "
                            + "nominee_phone VARCHAR(32) DEFAULT NULL, "
                            + "nominee_address TEXT, "
                            + "loan_amount DECIMAL(12,2) NOT NULL, "
                            + "collection_type VARCHAR(16) NOT NULL, "
                            + "collection_day INT DEFAULT NULL, "
                            + "installment_count INT NOT NULL, "
                            + "installment_amount DECIMAL(12,2) NOT NULL, "
                            + "total_amount DECIMAL(12,2) NOT NULL, "
                            + "issue_date DATE NOT NULL, "
                            + "notes TEXT, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_loan_borrower (borrower_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS loan_collections ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "loan_id INT NOT NULL, "
                            + "amount DECIMAL(12,2) NOT NULL, "
                            + "collected_on DATE NOT NULL, "
                            + "notes TEXT, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_collection_loan (loan_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        } catch (Exception ex) {
            log.warn("Could not ensure loan tables: {}", ex.getMessage());
        }
    }

    public List<BorrowerData> searchBorrowers(String term) {
        String q = term == null ? "" : term.trim();
        if (q.isEmpty()) {
            return List.of();
        }
        String like = "%" + q + "%";
        return jdbcTemplate.query(
                "SELECT id, name, phone, IFNULL(address,'') AS address, IFNULL(id_type,'') AS id_type, IFNULL(id_no,'') AS id_no "
                        + "FROM borrowers WHERE name LIKE ? OR phone LIKE ? ORDER BY name, id LIMIT 15",
                (rs, i) -> {
                    BorrowerData row = new BorrowerData();
                    row.setId(rs.getLong("id"));
                    row.setName(rs.getString("name"));
                    row.setPhone(rs.getString("phone"));
                    row.setAddress(rs.getString("address"));
                    row.setIdType(rs.getString("id_type"));
                    row.setIdNo(rs.getString("id_no"));
                    return row;
                },
                like,
                like
        );
    }

    @Transactional
    public SaveLoanResult create(SaveLoanRequest request) {
        String name = required(request.getName(), "Borrower name is required");
        String phone = digits(required(request.getPhone(), "Borrower phone is required"), "Borrower phone must be 10 digits");
        String address = required(request.getAddress(), "Borrower address is required");
        String idType = required(request.getIdType(), "ID type is required");
        String idNo = required(request.getIdNo(), "ID no is required");
        String nomineeName = required(request.getNomineeName(), "Nominee name is required");
        String nomineePhone = digits(required(request.getNomineePhone(), "Nominee phone is required"), "Nominee phone must be 10 digits");
        String nomineeAddress = nz(request.getNomineeAddress()).trim();
        BigDecimal loanAmount = money(request.getLoanAmount(), "Enter a valid loan amount");
        String collectionType = normalizeType(request.getCollectionType());
        int count = request.getInstallmentCount() == null ? 0 : request.getInstallmentCount();
        if (count < 1) {
            throw new RuntimeException("Enter how many collections");
        }
        BigDecimal installment = money(request.getInstallmentAmount(), "Enter each collection amount");
        Integer collectionDay = normalizeDay(collectionType, request.getCollectionDay());
        LocalDate issueDate = parseDate(request.getIssueDate());
        String notes = nz(request.getNotes()).trim();
        BigDecimal total = installment.multiply(BigDecimal.valueOf(count)).setScale(2, RoundingMode.HALF_UP);
        if (total.compareTo(loanAmount) < 0) {
            throw new RuntimeException("Total cannot be less than loan amount");
        }
        long borrowerId = resolveBorrower(request.getBorrowerId(), name, phone, address, idType, idNo);

        KeyHolder keys = new GeneratedKeyHolder();
        Long uid = currentUserId();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO loans (borrower_id, borrower_name, phone, address, id_type, id_no, "
                            + "nominee_name, nominee_phone, nominee_address, loan_amount, collection_type, collection_day, "
                            + "installment_count, installment_amount, total_amount, issue_date, notes, uid) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setLong(1, borrowerId);
            ps.setString(2, name);
            ps.setString(3, phone);
            ps.setString(4, address);
            ps.setString(5, idType);
            ps.setString(6, idNo);
            ps.setString(7, nomineeName);
            ps.setString(8, nomineePhone);
            ps.setString(9, nomineeAddress);
            ps.setBigDecimal(10, loanAmount);
            ps.setString(11, collectionType);
            if (collectionDay == null) {
                ps.setObject(12, null);
            } else {
                ps.setInt(12, collectionDay);
            }
            ps.setInt(13, count);
            ps.setBigDecimal(14, installment);
            ps.setBigDecimal(15, total);
            ps.setDate(16, Date.valueOf(issueDate));
            ps.setString(17, notes);
            if (uid == null) {
                ps.setObject(18, null);
            } else {
                ps.setLong(18, uid);
            }
            return ps;
        }, keys);

        long loanId = generatedId(keys);
        if (loanId <= 0) {
            Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
            loanId = last == null ? 0 : last;
        }
        if (loanId <= 0) {
            throw new RuntimeException("Failed to save loan");
        }
        SaveLoanResult result = new SaveLoanResult();
        result.setId(loanId);
        result.setBorrowerId(borrowerId);
        result.setTotalAmount(total.doubleValue());
        result.setInstallmentAmount(installment.doubleValue());
        return result;
    }

    public List<TrackerLoanData> tracker(String type, String term) {
        String filterType = nz(type).trim().toLowerCase(Locale.ROOT);
        if ("all".equals(filterType)) {
            filterType = "";
        }
        if (!filterType.isEmpty() && !TYPES.contains(filterType)) {
            throw new RuntimeException("Choose daily, weekly or monthly");
        }
        String q = nz(term).trim();
        StringBuilder sql = new StringBuilder(
                "SELECT l.id, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "l.collection_type, l.collection_day, l.loan_amount, l.installment_amount, "
                        + "l.installment_count, l.total_amount, l.issue_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount "
                        + "FROM loans l WHERE 1=1"
        );
        List<Object> args = new ArrayList<>();
        if (!filterType.isEmpty()) {
            sql.append(" AND l.collection_type = ?");
            args.add(filterType);
        }
        if (!q.isEmpty()) {
            sql.append(" AND (l.borrower_name LIKE ? OR l.phone LIKE ?)");
            String like = "%" + q + "%";
            args.add(like);
            args.add(like);
        }
        List<TrackerLoanData> rows = jdbcTemplate.query(
                sql.toString(),
                (rs, i) -> mapTrackerRow(rs),
                args.toArray()
        );
        LocalDate today = LocalDate.now();
        for (TrackerLoanData row : rows) {
            fillSchedule(row, today);
        }
        rows.sort(Comparator
                .comparing((TrackerLoanData row) -> Boolean.TRUE.equals(row.getClosed()))
                .thenComparing(row -> parseDue(row.getNextDueDate()), Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(TrackerLoanData::getId));
        return rows;
    }

    public LoanDateReportData dateReport(String fromValue, String toValue) {
        LocalDate from = parseRangeDate(fromValue, "From date is required", "Invalid from date");
        LocalDate to = parseRangeDate(toValue, "To date is required", "Invalid to date");
        if (from.isAfter(to)) {
            throw new RuntimeException("From date cannot be after to date");
        }
        List<TrackerLoanData> rows = jdbcTemplate.query(
                "SELECT l.id, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "l.collection_type, l.collection_day, l.loan_amount, l.installment_amount, "
                        + "l.installment_count, l.total_amount, l.issue_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount "
                        + "FROM loans l WHERE l.issue_date >= ? AND l.issue_date <= ? ORDER BY l.issue_date DESC, l.id DESC",
                (rs, i) -> mapTrackerRow(rs),
                Date.valueOf(from),
                Date.valueOf(to)
        );
        LocalDate today = LocalDate.now();
        BigDecimal totalLoan = BigDecimal.ZERO;
        BigDecimal totalCollectable = BigDecimal.ZERO;
        BigDecimal totalPaid = BigDecimal.ZERO;
        BigDecimal totalBalance = BigDecimal.ZERO;
        for (TrackerLoanData row : rows) {
            fillSchedule(row, today);
            totalLoan = totalLoan.add(BigDecimal.valueOf(row.getLoanAmount() == null ? 0 : row.getLoanAmount()));
            totalCollectable = totalCollectable.add(BigDecimal.valueOf(row.getTotalAmount() == null ? 0 : row.getTotalAmount()));
            totalPaid = totalPaid.add(BigDecimal.valueOf(row.getPaidAmount() == null ? 0 : row.getPaidAmount()));
            totalBalance = totalBalance.add(BigDecimal.valueOf(row.getRemaining() == null ? 0 : row.getRemaining()));
        }
        LoanDateReportData report = new LoanDateReportData();
        report.setFromDate(from.toString());
        report.setToDate(to.toString());
        report.setLoanCount(rows.size());
        report.setTotalLoan(totalLoan.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalCollectable(totalCollectable.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalPaid(totalPaid.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalBalance(totalBalance.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setLoans(rows);
        return report;
    }

    private TrackerLoanData mapTrackerRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        TrackerLoanData row = new TrackerLoanData();
        row.setId(rs.getLong("id"));
        long borrowerId = rs.getLong("borrower_id");
        row.setBorrowerId(rs.wasNull() ? null : borrowerId);
        row.setBorrowerName(rs.getString("borrower_name"));
        row.setPhone(rs.getString("phone"));
        row.setAddress(rs.getString("address"));
        row.setCollectionType(nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT));
        int day = rs.getInt("collection_day");
        row.setCollectionDay(rs.wasNull() ? null : day);
        row.setLoanAmount(moneyVal(rs.getBigDecimal("loan_amount")));
        row.setInstallmentAmount(moneyVal(rs.getBigDecimal("installment_amount")));
        row.setInstallmentCount(rs.getInt("installment_count"));
        row.setTotalAmount(moneyVal(rs.getBigDecimal("total_amount")));
        Date issue = rs.getDate("issue_date");
        row.setIssueDate(issue == null ? null : issue.toLocalDate().toString());
        row.setPaidCount(rs.getInt("paid_count"));
        row.setPaidAmount(moneyVal(rs.getBigDecimal("paid_amount")));
        return row;
    }

    public BorrowerReportData borrowerReport(Long borrowerId, String phone) {
        long id = borrowerId == null ? 0 : borrowerId;
        String mobile = nz(phone).trim();
        if (id <= 0 && mobile.isEmpty()) {
            throw new RuntimeException("Choose a borrower by name or phone");
        }
        String matchPhone = mobile;
        BorrowerReportData report = new BorrowerReportData();
        if (id > 0) {
            List<Map<String, Object>> people = jdbcTemplate.queryForList(
                    "SELECT id, name, phone, IFNULL(address,'') AS address, IFNULL(id_type,'') AS id_type, IFNULL(id_no,'') AS id_no "
                            + "FROM borrowers WHERE id = ?",
                    id
            );
            if (!people.isEmpty()) {
                Map<String, Object> person = people.get(0);
                report.setBorrowerId(((Number) person.get("id")).longValue());
                report.setName(nz(person.get("name") == null ? null : person.get("name").toString()));
                report.setPhone(nz(person.get("phone") == null ? null : person.get("phone").toString()));
                report.setAddress(nz(person.get("address") == null ? null : person.get("address").toString()));
                report.setIdType(nz(person.get("id_type") == null ? null : person.get("id_type").toString()));
                report.setIdNo(nz(person.get("id_no") == null ? null : person.get("id_no").toString()));
                if (matchPhone.isEmpty()) {
                    matchPhone = report.getPhone();
                }
            }
        }
        StringBuilder sql = new StringBuilder(
                "SELECT l.id, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "IFNULL(l.id_type,'') AS id_type, IFNULL(l.id_no,'') AS id_no, "
                        + "IFNULL(l.nominee_name,'') AS nominee_name, IFNULL(l.nominee_phone,'') AS nominee_phone, "
                        + "IFNULL(l.nominee_address,'') AS nominee_address, IFNULL(l.notes,'') AS notes, "
                        + "l.loan_amount, l.collection_type, l.collection_day, l.installment_count, "
                        + "l.installment_amount, l.total_amount, l.issue_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount "
                        + "FROM loans l WHERE "
        );
        List<Object> args = new ArrayList<>();
        if (id > 0 && !matchPhone.isEmpty()) {
            sql.append("(l.borrower_id = ? OR l.phone = ?)");
            args.add(id);
            args.add(matchPhone);
        } else if (id > 0) {
            sql.append("l.borrower_id = ?");
            args.add(id);
        } else {
            sql.append("l.phone = ?");
            args.add(matchPhone);
        }
        sql.append(" ORDER BY l.id DESC");
        List<BorrowerLoanDetail> loans = jdbcTemplate.query(
                sql.toString(),
                (rs, i) -> {
                    BorrowerLoanDetail row = new BorrowerLoanDetail();
                    row.setId(rs.getLong("id"));
                    row.setBorrowerName(rs.getString("borrower_name"));
                    row.setPhone(rs.getString("phone"));
                    row.setAddress(rs.getString("address"));
                    row.setIdType(rs.getString("id_type"));
                    row.setIdNo(rs.getString("id_no"));
                    row.setNomineeName(rs.getString("nominee_name"));
                    row.setNomineePhone(rs.getString("nominee_phone"));
                    row.setNomineeAddress(rs.getString("nominee_address"));
                    row.setNotes(rs.getString("notes"));
                    row.setCollectionType(nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT));
                    int day = rs.getInt("collection_day");
                    row.setCollectionDay(rs.wasNull() ? null : day);
                    row.setLoanAmount(moneyVal(rs.getBigDecimal("loan_amount")));
                    row.setInstallmentAmount(moneyVal(rs.getBigDecimal("installment_amount")));
                    row.setInstallmentCount(rs.getInt("installment_count"));
                    row.setTotalAmount(moneyVal(rs.getBigDecimal("total_amount")));
                    Date issue = rs.getDate("issue_date");
                    row.setIssueDate(issue == null ? null : issue.toLocalDate().toString());
                    row.setPaidCount(rs.getInt("paid_count"));
                    row.setPaidAmount(moneyVal(rs.getBigDecimal("paid_amount")));
                    return row;
                },
                args.toArray()
        );
        if (loans.isEmpty() && report.getName() == null) {
            throw new RuntimeException("No loans found for this borrower");
        }
        LocalDate today = LocalDate.now();
        BigDecimal totalLoan = BigDecimal.ZERO;
        BigDecimal totalCollectable = BigDecimal.ZERO;
        BigDecimal totalPaid = BigDecimal.ZERO;
        BigDecimal totalBalance = BigDecimal.ZERO;
        int openCount = 0;
        for (BorrowerLoanDetail loan : loans) {
            fillSchedule(loan, today);
            int count = loan.getInstallmentCount() == null ? 0 : loan.getInstallmentCount();
            int paidCount = loan.getPaidCount() == null ? 0 : loan.getPaidCount();
            loan.setRemainingCount(Math.max(0, count - paidCount));
            BigDecimal total = BigDecimal.valueOf(loan.getTotalAmount() == null ? 0 : loan.getTotalAmount());
            BigDecimal principal = BigDecimal.valueOf(loan.getLoanAmount() == null ? 0 : loan.getLoanAmount());
            loan.setProfitAmount(total.subtract(principal).setScale(2, RoundingMode.HALF_UP).doubleValue());
            loan.setCollections(collectionsOldestFirst(loan.getId()));
            totalLoan = totalLoan.add(principal);
            totalCollectable = totalCollectable.add(total);
            totalPaid = totalPaid.add(BigDecimal.valueOf(loan.getPaidAmount() == null ? 0 : loan.getPaidAmount()));
            totalBalance = totalBalance.add(BigDecimal.valueOf(loan.getRemaining() == null ? 0 : loan.getRemaining()));
            if (!Boolean.TRUE.equals(loan.getClosed())) {
                openCount++;
            }
        }
        if (report.getName() == null && !loans.isEmpty()) {
            BorrowerLoanDetail first = loans.get(0);
            report.setBorrowerId(id > 0 ? id : null);
            report.setName(first.getBorrowerName());
            report.setPhone(first.getPhone());
            report.setAddress(first.getAddress());
            report.setIdType(first.getIdType());
            report.setIdNo(first.getIdNo());
        }
        report.setLoans(loans);
        report.setLoanCount(loans.size());
        report.setOpenCount(openCount);
        report.setTotalLoan(totalLoan.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalCollectable(totalCollectable.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalPaid(totalPaid.setScale(2, RoundingMode.HALF_UP).doubleValue());
        report.setTotalBalance(totalBalance.setScale(2, RoundingMode.HALF_UP).doubleValue());
        return report;
    }

    private List<CollectionRow> collectionsOldestFirst(long loanId) {
        List<Map<String, Object>> loanRows = jdbcTemplate.queryForList(
                "SELECT installment_amount, installment_count FROM loans WHERE id = ?",
                loanId
        );
        BigDecimal emi = loanRows.isEmpty() ? BigDecimal.ZERO : decimal(loanRows.get(0).get("installment_amount"));
        int count = 0;
        if (!loanRows.isEmpty() && loanRows.get(0).get("installment_count") instanceof Number n) {
            count = n.intValue();
        }
        List<CollectionRow> rows = jdbcTemplate.query(
                "SELECT id, amount, collected_on, IFNULL(notes,'') AS notes "
                        + "FROM loan_collections WHERE loan_id = ? ORDER BY collected_on ASC, id ASC",
                (rs, i) -> {
                    CollectionRow row = new CollectionRow();
                    row.setId(rs.getLong("id"));
                    row.setLoanId(loanId);
                    row.setAmount(moneyVal(rs.getBigDecimal("amount")));
                    Date on = rs.getDate("collected_on");
                    row.setCollectedOn(on == null ? null : on.toLocalDate().toString());
                    row.setNotes(rs.getString("notes"));
                    return row;
                },
                loanId
        );
        annotateCollections(rows, emi, count);
        return rows;
    }

    public List<CollectionRow> collections(long loanId) {
        requireLoan(loanId);
        return collectionsOldestFirst(loanId);
    }

    public List<CollectionRow> paymentHistory(String term, Long borrowerId) {
        String q = nz(term).trim();
        StringBuilder sql = new StringBuilder(
                "SELECT c.id, c.loan_id, c.amount, c.collected_on, IFNULL(c.notes,'') AS notes, "
                        + "l.borrower_id, l.borrower_name, l.phone, l.installment_amount, l.installment_count, "
                        + "l.collection_type, l.collection_day "
                        + "FROM loan_collections c JOIN loans l ON l.id = c.loan_id WHERE 1=1"
        );
        List<Object> args = new ArrayList<>();
        if (borrowerId != null && borrowerId > 0) {
            sql.append(" AND l.borrower_id = ?");
            args.add(borrowerId);
        }
        if (!q.isEmpty()) {
            sql.append(" AND (l.borrower_name LIKE ? OR l.phone LIKE ?)");
            String like = "%" + q + "%";
            args.add(like);
            args.add(like);
        }
        sql.append(" ORDER BY c.collected_on ASC, c.id ASC");
        Map<Long, BigDecimal> emiByLoan = new HashMap<>();
        Map<Long, Integer> countByLoan = new HashMap<>();
        List<CollectionRow> rows = jdbcTemplate.query(
                sql.toString(),
                (rs, i) -> {
                    long loanId = rs.getLong("loan_id");
                    emiByLoan.putIfAbsent(loanId, decimal(rs.getBigDecimal("installment_amount")));
                    countByLoan.putIfAbsent(loanId, rs.getInt("installment_count"));
                    CollectionRow row = new CollectionRow();
                    row.setId(rs.getLong("id"));
                    row.setLoanId(loanId);
                    row.setBorrowerId(rs.getLong("borrower_id"));
                    row.setBorrowerName(rs.getString("borrower_name"));
                    row.setPhone(rs.getString("phone"));
                    String type = nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT);
                    int day = rs.getInt("collection_day");
                    row.setScheduleLabel(scheduleLabel(type, rs.wasNull() ? null : day));
                    row.setAmount(moneyVal(rs.getBigDecimal("amount")));
                    Date on = rs.getDate("collected_on");
                    row.setCollectedOn(on == null ? null : on.toLocalDate().toString());
                    row.setNotes(rs.getString("notes"));
                    return row;
                },
                args.toArray()
        );
        Map<Long, List<CollectionRow>> byLoan = new LinkedHashMap<>();
        for (CollectionRow row : rows) {
            byLoan.computeIfAbsent(row.getLoanId(), k -> new ArrayList<>()).add(row);
        }
        for (Map.Entry<Long, List<CollectionRow>> e : byLoan.entrySet()) {
            annotateCollections(
                    e.getValue(),
                    emiByLoan.getOrDefault(e.getKey(), BigDecimal.ZERO),
                    countByLoan.getOrDefault(e.getKey(), 0)
            );
        }
        rows.sort(Comparator
                .comparing((CollectionRow row) -> parseDue(row.getCollectedOn()), Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(CollectionRow::getId, Comparator.nullsLast(Comparator.reverseOrder())));
        return rows;
    }

    private void annotateCollections(List<CollectionRow> rows, BigDecimal emi, int count) {
        if (emi == null || emi.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        BigDecimal cursor = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (CollectionRow row : rows) {
            BigDecimal left = BigDecimal.valueOf(row.getAmount() == null ? 0 : row.getAmount()).setScale(2, RoundingMode.HALF_UP);
            int firstEmi = installmentNo(cursor, emi, count);
            StringBuilder detail = new StringBuilder();
            boolean complete = false;
            boolean partial = false;
            while (left.compareTo(BigDecimal.ZERO) > 0) {
                int emiNo = installmentNo(cursor, emi, count);
                BigDecimal into = cursor.remainder(emi);
                BigDecimal need = emi.subtract(into).setScale(2, RoundingMode.HALF_UP);
                if (need.compareTo(BigDecimal.ZERO) <= 0) {
                    need = emi;
                }
                BigDecimal take = left.min(need);
                BigDecimal after = into.add(take);
                boolean filled = after.compareTo(emi) >= 0;
                if (detail.length() > 0) {
                    detail.append(" + ");
                }
                if (filled) {
                    detail.append("EMI ").append(emiNo).append(" complete");
                    complete = true;
                } else {
                    detail.append("EMI ").append(emiNo).append(" · ₹").append(after.toPlainString())
                            .append(" / ₹").append(emi.toPlainString());
                    partial = true;
                }
                cursor = cursor.add(take);
                left = left.subtract(take);
            }
            row.setInstallmentNo(firstEmi);
            row.setDetail(detail.toString());
            row.setStatusLabel(partial ? "Partial" : complete ? "Paid" : "Paid");
        }
    }

    private int installmentNo(BigDecimal paidSoFar, BigDecimal emi, int count) {
        int no = paidSoFar.divide(emi, 0, RoundingMode.DOWN).intValue() + 1;
        if (count > 0) {
            no = Math.min(Math.max(no, 1), count);
        }
        return Math.max(no, 1);
    }

    @Transactional
    public CollectResult collect(long loanId, CollectRequest request) {
        Map<String, Object> loan = requireLoan(loanId);
        BigDecimal total = decimal(loan.get("total_amount"));
        BigDecimal paid = paidAmount(loanId);
        BigDecimal remaining = total.subtract(paid).setScale(2, RoundingMode.HALF_UP);
        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("This loan is already fully collected");
        }
        BigDecimal amount = money(request.getAmount(), "Enter a valid collection amount");
        if (amount.compareTo(remaining) > 0) {
            throw new RuntimeException("Amount cannot be more than remaining ₹" + remaining.toPlainString());
        }
        LocalDate collectedOn = parseCollectDate(request.getCollectedOn());
        String notes = nz(request.getNotes()).trim();
        Long uid = currentUserId();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO loan_collections (loan_id, amount, collected_on, notes, uid) VALUES (?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setLong(1, loanId);
            ps.setBigDecimal(2, amount);
            ps.setDate(3, Date.valueOf(collectedOn));
            ps.setString(4, notes);
            if (uid == null) {
                ps.setObject(5, null);
            } else {
                ps.setLong(5, uid);
            }
            return ps;
        }, keys);
        long id = generatedId(keys);
        if (id <= 0) {
            Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
            id = last == null ? 0 : last;
        }
        if (id <= 0) {
            throw new RuntimeException("Failed to save collection");
        }
        BigDecimal nextRemaining = remaining.subtract(amount).setScale(2, RoundingMode.HALF_UP);
        CollectResult result = new CollectResult();
        result.setId(id);
        result.setLoanId(loanId);
        result.setAmount(amount.doubleValue());
        result.setRemaining(Math.max(0, nextRemaining.doubleValue()));
        result.setPaidCount(completedInstallments(paid.add(amount), decimal(loan.get("installment_amount")), countOf(loan.get("installment_count"))));
        result.setClosed(nextRemaining.compareTo(BigDecimal.ZERO) <= 0);
        return result;
    }

    private Map<String, Object> requireLoan(long loanId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, total_amount, installment_amount, installment_count FROM loans WHERE id = ?",
                loanId
        );
        if (rows.isEmpty()) {
            throw new RuntimeException("Loan not found");
        }
        return rows.get(0);
    }

    private BigDecimal paidAmount(long loanId) {
        BigDecimal paid = jdbcTemplate.query(
                "SELECT IFNULL(SUM(amount), 0) FROM loan_collections WHERE loan_id = ?",
                rs -> rs.next() ? rs.getBigDecimal(1) : BigDecimal.ZERO,
                loanId
        );
        return decimal(paid);
    }

    private int completedInstallments(BigDecimal paid, BigDecimal emi, int count) {
        if (emi == null || emi.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        int done = paid.divide(emi, 0, RoundingMode.DOWN).intValue();
        if (count > 0) {
            done = Math.min(done, count);
        }
        return Math.max(done, 0);
    }

    private int countOf(Object value) {
        if (value instanceof Number n) {
            return n.intValue();
        }
        return 0;
    }

    private void fillSchedule(TrackerLoanData row, LocalDate today) {
        BigDecimal total = BigDecimal.valueOf(row.getTotalAmount() == null ? 0 : row.getTotalAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal paid = BigDecimal.valueOf(row.getPaidAmount() == null ? 0 : row.getPaidAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal emi = BigDecimal.valueOf(row.getInstallmentAmount() == null ? 0 : row.getInstallmentAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = total.subtract(paid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        int count = row.getInstallmentCount() == null ? 0 : row.getInstallmentCount();
        int completed = completedInstallments(paid, emi, count);
        row.setPaidCount(completed);
        row.setRemaining(remaining.doubleValue());
        boolean closed = remaining.compareTo(BigDecimal.ZERO) <= 0;
        row.setClosed(closed);
        BigDecimal currentPaid = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal currentDue = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal currentBalance = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (!closed && emi.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal covered = emi.multiply(BigDecimal.valueOf(completed));
            currentPaid = paid.subtract(covered).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            currentDue = remaining.add(currentPaid).min(emi).setScale(2, RoundingMode.HALF_UP);
            currentBalance = currentDue.subtract(currentPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        }
        row.setCurrentPaid(currentPaid.doubleValue());
        row.setCurrentDue(currentDue.doubleValue());
        row.setCurrentBalance(currentBalance.doubleValue());
        row.setScheduleLabel(scheduleLabel(row.getCollectionType(), row.getCollectionDay()));
        LocalDate issue = row.getIssueDate() == null ? today : LocalDate.parse(row.getIssueDate());
        int dueIndex = Math.min(completed, Math.max(0, count - 1));
        LocalDate nextDue = nextDueDate(issue, row.getCollectionType(), row.getCollectionDay(), closed ? Math.max(0, count - 1) : dueIndex);
        row.setNextDueDate(nextDue.toString());
        if (closed) {
            row.setTodayDue(false);
            row.setOverdueDays(0);
            row.setStatus("CLOSED");
            return;
        }
        boolean todayDue = nextDue.equals(today);
        int overdue = nextDue.isBefore(today) ? (int) ChronoUnit.DAYS.between(nextDue, today) : 0;
        row.setTodayDue(todayDue);
        row.setOverdueDays(overdue);
        row.setStatus(todayDue ? "TODAY" : overdue > 0 ? "OVERDUE" : "UPCOMING");
    }

    private LocalDate nextDueDate(LocalDate issue, String type, Integer day, int paidCount) {
        LocalDate first = firstDue(issue, type, day);
        int steps = Math.max(0, paidCount);
        if ("weekly".equals(type)) {
            return first.plusWeeks(steps);
        }
        if ("monthly".equals(type)) {
            YearMonth month = YearMonth.from(first).plusMonths(steps);
            int want = day == null ? first.getDayOfMonth() : day;
            return clampDay(month, want);
        }
        return first.plusDays(steps);
    }

    private LocalDate firstDue(LocalDate issue, String type, Integer day) {
        if ("weekly".equals(type)) {
            int want = day == null ? issue.getDayOfWeek().getValue() : day;
            LocalDate cursor = issue;
            while (cursor.getDayOfWeek().getValue() != want) {
                cursor = cursor.plusDays(1);
            }
            return cursor;
        }
        if ("monthly".equals(type)) {
            int want = day == null ? issue.getDayOfMonth() : day;
            LocalDate candidate = clampDay(YearMonth.from(issue), want);
            if (candidate.isBefore(issue)) {
                candidate = clampDay(YearMonth.from(issue).plusMonths(1), want);
            }
            return candidate;
        }
        return issue;
    }

    private LocalDate clampDay(YearMonth month, int day) {
        int last = month.lengthOfMonth();
        return month.atDay(Math.min(Math.max(day, 1), last));
    }

    private String scheduleLabel(String type, Integer day) {
        if ("weekly".equals(type)) {
            return weekdayName(day) + " · Weekly";
        }
        if ("monthly".equals(type)) {
            return ordinal(day) + " of month · Monthly";
        }
        return "Daily";
    }

    private String weekdayName(Integer day) {
        return switch (day == null ? 0 : day) {
            case 1 -> "Monday";
            case 2 -> "Tuesday";
            case 3 -> "Wednesday";
            case 4 -> "Thursday";
            case 5 -> "Friday";
            case 6 -> "Saturday";
            case 7 -> "Sunday";
            default -> "Weekly";
        };
    }

    private String ordinal(Integer day) {
        int d = day == null ? 0 : day;
        if (d < 1) {
            return "Monthly";
        }
        if (d >= 11 && d <= 13) {
            return d + "th";
        }
        return switch (d % 10) {
            case 1 -> d + "st";
            case 2 -> d + "nd";
            case 3 -> d + "rd";
            default -> d + "th";
        };
    }

    private LocalDate parseDue(String value) {
        try {
            return value == null || value.isBlank() ? null : LocalDate.parse(value);
        } catch (Exception ex) {
            return null;
        }
    }

    private LocalDate parseCollectDate(String value) {
        try {
            return LocalDate.parse(required(value, "Collection date is required"));
        } catch (RuntimeException ex) {
            if ("Collection date is required".equals(ex.getMessage())) {
                throw ex;
            }
            throw new RuntimeException("Invalid collection date");
        } catch (Exception ex) {
            throw new RuntimeException("Invalid collection date");
        }
    }

    private double moneyVal(BigDecimal value) {
        return decimal(value).doubleValue();
    }

    private BigDecimal decimal(Object value) {
        if (value instanceof BigDecimal n) {
            return n.setScale(2, RoundingMode.HALF_UP);
        }
        if (value instanceof Number n) {
            return BigDecimal.valueOf(n.doubleValue()).setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }

    private long resolveBorrower(Long requestedId, String name, String phone, String address, String idType, String idNo) {
        Long uid = currentUserId();
        if (requestedId != null && requestedId > 0) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT name, phone, IFNULL(address,'') AS address, IFNULL(id_type,'') AS id_type, IFNULL(id_no,'') AS id_no "
                            + "FROM borrowers WHERE id = ?",
                    requestedId
            );
            if (rows.isEmpty()) {
                throw new RuntimeException("Selected borrower was not found");
            }
            Map<String, Object> row = rows.get(0);
            boolean same = eq(name, row.get("name"))
                    && eq(phone, row.get("phone"))
                    && eq(address, row.get("address"))
                    && eq(idType, row.get("id_type"))
                    && eq(idNo, row.get("id_no"));
            if (same) {
                return requestedId;
            }
        }
        KeyHolder keys = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO borrowers (name, phone, address, id_type, id_no, uid) VALUES (?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, name);
            ps.setString(2, phone);
            ps.setString(3, address);
            ps.setString(4, idType);
            ps.setString(5, idNo);
            if (uid == null) {
                ps.setObject(6, null);
            } else {
                ps.setLong(6, uid);
            }
            return ps;
        }, keys);
        long id = generatedId(keys);
        if (id <= 0) {
            Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
            id = last == null ? 0 : last;
        }
        if (id <= 0) {
            throw new RuntimeException("Failed to save borrower");
        }
        return id;
    }

    private String normalizeType(String value) {
        String type = nz(value).trim().toLowerCase(Locale.ROOT);
        if (!TYPES.contains(type)) {
            throw new RuntimeException("Choose daily, weekly or monthly collection");
        }
        return type;
    }

    private Integer normalizeDay(String type, Integer day) {
        if ("daily".equals(type)) {
            return null;
        }
        if (day == null) {
            throw new RuntimeException("weekly".equals(type) ? "Choose collection day" : "Choose collection date of the month");
        }
        if ("weekly".equals(type) && (day < 1 || day > 7)) {
            throw new RuntimeException("Choose a weekday");
        }
        if ("monthly".equals(type) && (day < 1 || day > 31)) {
            throw new RuntimeException("Choose a date between 1 and 31");
        }
        return day;
    }

    private LocalDate parseRangeDate(String value, String emptyMessage, String invalidMessage) {
        try {
            return LocalDate.parse(required(value, emptyMessage));
        } catch (RuntimeException ex) {
            if (emptyMessage.equals(ex.getMessage())) {
                throw ex;
            }
            throw new RuntimeException(invalidMessage);
        } catch (Exception ex) {
            throw new RuntimeException(invalidMessage);
        }
    }

    private LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(required(value, "Issue date is required"));
        } catch (RuntimeException ex) {
            if ("Issue date is required".equals(ex.getMessage())) {
                throw ex;
            }
            throw new RuntimeException("Invalid issue date");
        } catch (Exception ex) {
            throw new RuntimeException("Invalid issue date");
        }
    }

    private BigDecimal money(Double value, String message) {
        if (value == null || value <= 0 || Double.isNaN(value)) {
            throw new RuntimeException(message);
        }
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }

    private String digits(String value, String message) {
        if (!value.matches("\\d{10}")) {
            throw new RuntimeException(message);
        }
        return value;
    }

    private boolean eq(String left, Object right) {
        return nz(left).trim().equalsIgnoreCase(nz(right == null ? null : right.toString()).trim());
    }

    private long generatedId(KeyHolder keys) {
        try {
            Number key = keys.getKey();
            if (key != null && key.longValue() > 0) {
                return key.longValue();
            }
        } catch (Exception ignored) {
            // MySQL can return more than one generated column
        }
        List<Map<String, Object>> list = keys.getKeyList();
        if (list != null) {
            for (Map<String, Object> row : list) {
                for (Object value : row.values()) {
                    if (value instanceof Number n && n.longValue() > 0) {
                        return n.longValue();
                    }
                }
            }
        }
        return 0;
    }

    private Long currentUserId() {
        AppUser user = AppContext.get();
        return user == null ? null : user.getId();
    }

    private String required(String value, String message) {
        if (value == null || value.trim().isEmpty()) {
            throw new RuntimeException(message);
        }
        return value.trim();
    }

    private String nz(String value) {
        return value == null ? "" : value;
    }
}
