package com.billing.loan;

import com.billing.account.AccountService;
import com.billing.data.AppUser;
import com.billing.filters.AppContext;
import com.billing.loan.dto.BorrowerData;
import com.billing.loan.dto.BorrowerLoanDetail;
import com.billing.loan.dto.BorrowerReportData;
import com.billing.loan.dto.CollectRequest;
import com.billing.loan.dto.CollectResult;
import com.billing.loan.dto.CollectionRow;
import com.billing.loan.dto.DashboardData;
import com.billing.loan.dto.DashboardDayPoint;
import com.billing.loan.dto.DashboardDueRow;
import com.billing.loan.dto.DashboardTypeSlice;
import com.billing.loan.dto.LoanDateReportData;
import com.billing.loan.dto.SaveLoanRequest;
import com.billing.loan.dto.SaveLoanResult;
import com.billing.loan.dto.SavingCustomerData;
import com.billing.loan.dto.SavingEntryData;
import com.billing.loan.dto.SavingLedgerData;
import com.billing.loan.dto.TrackerLoanData;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.context.annotation.DependsOn;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@DependsOn("accountService")
@RequiredArgsConstructor
public class LoanService {

    private static final Set<String> TYPES = Set.of("daily", "weekly", "monthly");
    private static final String LOAN_NO_PREFIX = "EK";
    private static final Map<String, String> NOMINEE_RELATIONS = Map.ofEntries(
            Map.entry("father", "Father"),
            Map.entry("mother", "Mother"),
            Map.entry("son", "Son"),
            Map.entry("daughter", "Daughter"),
            Map.entry("wife", "Wife"),
            Map.entry("husband", "Husband"),
            Map.entry("grandfather", "Grandfather"),
            Map.entry("grandmother", "Grandmother"),
            Map.entry("friends", "Friends"),
            Map.entry("brother", "Brother"),
            Map.entry("sister", "Sister"),
            Map.entry("father in law", "Father in law"),
            Map.entry("mother in law", "Mother in law"),
            Map.entry("brother in law", "Brother in law"),
            Map.entry("sister in law", "Sister in law")
    );

    private final JdbcTemplate jdbcTemplate;
    private final AccountService accountService;
    private final LoanDocumentService loanDocumentService;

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
                            + "loan_no VARCHAR(32) DEFAULT NULL, "
                            + "borrower_id INT NOT NULL, "
                            + "borrower_name VARCHAR(255) NOT NULL, "
                            + "phone VARCHAR(32) NOT NULL, "
                            + "address TEXT, "
                            + "id_type VARCHAR(64) DEFAULT NULL, "
                            + "id_no VARCHAR(64) DEFAULT NULL, "
                            + "nominee_name VARCHAR(255) DEFAULT NULL, "
                            + "nominee_phone VARCHAR(32) DEFAULT NULL, "
                            + "nominee_relation VARCHAR(64) DEFAULT NULL, "
                            + "nominee_address TEXT, "
                            + "loan_amount DECIMAL(12,2) NOT NULL, "
                            + "saving_amount DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "collection_type VARCHAR(16) NOT NULL, "
                            + "collection_day INT DEFAULT NULL, "
                            + "installment_count INT NOT NULL, "
                            + "installment_amount DECIMAL(12,2) NOT NULL, "
                            + "total_amount DECIMAL(12,2) NOT NULL, "
                            + "issue_date DATE NOT NULL, "
                            + "emi_start_date DATE DEFAULT NULL, "
                            + "notes TEXT, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "UNIQUE KEY uk_loan_no (loan_no), "
                            + "KEY idx_loan_borrower (borrower_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            ensureLoanNoColumn();
            ensureColumn("loans", "nominee_relation", "VARCHAR(64) DEFAULT NULL AFTER nominee_phone");
            ensureColumn("loans", "emi_start_date", "DATE DEFAULT NULL AFTER issue_date");
            ensureColumn("loans", "saving_amount", "DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER loan_amount");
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
            ensureCollectionPayColumns();
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS borrower_savings ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "borrower_id INT NOT NULL, "
                            + "loan_id INT NULL, "
                            + "collection_id INT NULL, "
                            + "amount DECIMAL(12,2) NOT NULL, "
                            + "collected_on DATE NOT NULL, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_saving_borrower (borrower_id), "
                            + "KEY idx_saving_loan (loan_id), "
                            + "KEY idx_saving_collection (collection_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            ensureSavingSettleColumns();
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
                "SELECT b.id, b.name, b.phone, IFNULL(b.address,'') AS address, IFNULL(b.id_type,'') AS id_type, "
                        + "IFNULL(b.id_no,'') AS id_no, "
                        + "IFNULL((SELECT l.loan_no FROM loans l WHERE l.borrower_id = b.id OR l.phone = b.phone "
                        + "ORDER BY l.id DESC LIMIT 1), '') AS loan_no "
                        + "FROM borrowers b WHERE b.name LIKE ? OR b.phone LIKE ? "
                        + "OR EXISTS (SELECT 1 FROM loans l WHERE (l.borrower_id = b.id OR l.phone = b.phone) "
                        + "AND (IFNULL(l.loan_no,'') LIKE ? OR CAST(l.id AS CHAR) LIKE ?)) "
                        + "ORDER BY b.name, b.id LIMIT 15",
                (rs, i) -> {
                    BorrowerData row = new BorrowerData();
                    row.setId(rs.getLong("id"));
                    row.setName(rs.getString("name"));
                    row.setPhone(rs.getString("phone"));
                    row.setAddress(rs.getString("address"));
                    row.setLoanNo(rs.getString("loan_no"));
                    row.setIdType(rs.getString("id_type"));
                    row.setIdNo(rs.getString("id_no"));
                    return row;
                },
                like,
                like,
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
        String nomineeRelation = normalizeNomineeRelation(request.getNomineeRelation());
        String nomineeAddress = nz(request.getNomineeAddress()).trim();
        BigDecimal loanAmount = money(request.getLoanAmount(), "Enter a valid loan amount");
        BigDecimal savingAmount = moneyNonNeg(request.getSavingAmount());
        String collectionType = normalizeType(request.getCollectionType());
        int count = request.getInstallmentCount() == null ? 0 : request.getInstallmentCount();
        if (count < 1) {
            throw new RuntimeException("Enter how many collections");
        }
        BigDecimal installment = money(request.getInstallmentAmount(), "Enter each collection amount");
        Integer collectionDay = normalizeDay(collectionType, request.getCollectionDay());
        LocalDate issueDate = parseDate(request.getIssueDate());
        LocalDate emiStartDate = parseDate(request.getEmiStartDate() == null || request.getEmiStartDate().isBlank()
                ? request.getIssueDate()
                : request.getEmiStartDate());
        String notes = nz(request.getNotes()).trim();
        BigDecimal total = installment.multiply(BigDecimal.valueOf(count)).setScale(2, RoundingMode.HALF_UP);
        if (total.compareTo(loanAmount) < 0) {
            throw new RuntimeException("Total cannot be less than loan amount");
        }
        long borrowerId = resolveBorrower(request.getBorrowerId(), name, phone, address, idType, idNo);
        String loanNo = nextLoanNo();

        KeyHolder keys = new GeneratedKeyHolder();
        Long uid = currentUserId();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO loans (loan_no, borrower_id, borrower_name, phone, address, id_type, id_no, "
                            + "nominee_name, nominee_phone, nominee_relation, nominee_address, loan_amount, saving_amount, collection_type, collection_day, "
                            + "installment_count, installment_amount, total_amount, issue_date, emi_start_date, notes, uid) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, loanNo);
            ps.setLong(2, borrowerId);
            ps.setString(3, name);
            ps.setString(4, phone);
            ps.setString(5, address);
            ps.setString(6, idType);
            ps.setString(7, idNo);
            ps.setString(8, nomineeName);
            ps.setString(9, nomineePhone);
            ps.setString(10, nomineeRelation);
            ps.setString(11, nomineeAddress);
            ps.setBigDecimal(12, loanAmount);
            ps.setBigDecimal(13, savingAmount);
            ps.setString(14, collectionType);
            if (collectionDay == null) {
                ps.setObject(15, null);
            } else {
                ps.setInt(15, collectionDay);
            }
            ps.setInt(16, count);
            ps.setBigDecimal(17, installment);
            ps.setBigDecimal(18, total);
            ps.setDate(19, Date.valueOf(issueDate));
            ps.setDate(20, Date.valueOf(emiStartDate));
            ps.setString(21, notes);
            if (uid == null) {
                ps.setObject(22, null);
            } else {
                ps.setLong(22, uid);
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
        result.setLoanNo(loanNo);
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
                "SELECT l.id, IFNULL(l.loan_no,'') AS loan_no, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "l.collection_type, l.collection_day, l.loan_amount, IFNULL(l.saving_amount,0) AS saving_amount, l.installment_amount, "
                        + "l.installment_count, l.total_amount, l.issue_date, "
                        + "IFNULL(l.emi_start_date, l.issue_date) AS emi_start_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.loan_id = l.id), 0) AS saving_collected, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.borrower_id = l.borrower_id), 0) AS borrower_saving_total "
                        + "FROM loans l WHERE 1=1"
        );
        List<Object> args = new ArrayList<>();
        if (!filterType.isEmpty()) {
            sql.append(" AND l.collection_type = ?");
            args.add(filterType);
        }
        appendNamePhoneLoanSearch(sql, args, q, "l");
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
                "SELECT l.id, IFNULL(l.loan_no,'') AS loan_no, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "l.collection_type, l.collection_day, l.loan_amount, IFNULL(l.saving_amount,0) AS saving_amount, l.installment_amount, "
                        + "l.installment_count, l.total_amount, l.issue_date, "
                        + "IFNULL(l.emi_start_date, l.issue_date) AS emi_start_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.loan_id = l.id), 0) AS saving_collected, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.borrower_id = l.borrower_id), 0) AS borrower_saving_total "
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

    public DashboardData dashboard(String fromValue, String toValue) {
        LocalDate from = parseRangeDate(fromValue, "From date is required", "Invalid from date");
        LocalDate to = parseRangeDate(toValue, "To date is required", "Invalid to date");
        if (from.isAfter(to)) {
            throw new RuntimeException("From date cannot be after to date");
        }
        DashboardData data = new DashboardData();
        data.setFromDate(from.toString());
        data.setToDate(to.toString());
        jdbcTemplate.query(
                "SELECT COUNT(*) AS n, IFNULL(SUM(loan_amount),0) AS loan, IFNULL(SUM(total_amount),0) AS tot "
                        + "FROM loans WHERE issue_date >= ? AND issue_date <= ?",
                rs -> {
                    if (rs.next()) {
                        data.setLoansIssued(rs.getInt("n"));
                        data.setLoanAmount(moneyVal(rs.getBigDecimal("loan")));
                        data.setCollectable(moneyVal(rs.getBigDecimal("tot")));
                    }
                    return null;
                },
                Date.valueOf(from),
                Date.valueOf(to)
        );
        jdbcTemplate.query(
                "SELECT COUNT(*) AS n, IFNULL(SUM(amount),0) AS amt FROM loan_collections "
                        + "WHERE collected_on >= ? AND collected_on <= ?",
                rs -> {
                    if (rs.next()) {
                        data.setCollectionCount(rs.getInt("n"));
                        data.setCollectionAmount(moneyVal(rs.getBigDecimal("amt")));
                    }
                    return null;
                },
                Date.valueOf(from),
                Date.valueOf(to)
        );
        Map<String, DashboardTypeSlice> typeMap = new LinkedHashMap<>();
        for (String type : List.of("daily", "weekly", "monthly")) {
            DashboardTypeSlice slice = new DashboardTypeSlice();
            slice.setType(type.substring(0, 1).toUpperCase(Locale.ROOT) + type.substring(1));
            slice.setLoans(0);
            slice.setAmount(0d);
            typeMap.put(type, slice);
        }
        jdbcTemplate.query(
                "SELECT LOWER(collection_type) AS t, COUNT(*) AS n, IFNULL(SUM(loan_amount),0) AS amt "
                        + "FROM loans WHERE issue_date >= ? AND issue_date <= ? GROUP BY LOWER(collection_type)",
                (rs, i) -> {
                    String type = nz(rs.getString("t")).toLowerCase(Locale.ROOT);
                    DashboardTypeSlice slice = typeMap.get(type);
                    if (slice == null) {
                        slice = new DashboardTypeSlice();
                        slice.setType(type.isEmpty() ? "Other" : type.substring(0, 1).toUpperCase(Locale.ROOT) + type.substring(1));
                        typeMap.put(type, slice);
                    }
                    slice.setLoans(rs.getInt("n"));
                    slice.setAmount(moneyVal(rs.getBigDecimal("amt")));
                    return slice;
                },
                Date.valueOf(from),
                Date.valueOf(to)
        );
        data.setByType(new ArrayList<>(typeMap.values()));
        Map<String, DashboardDayPoint> collected = new LinkedHashMap<>();
        Map<String, DashboardDayPoint> issued = new LinkedHashMap<>();
        for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
            collected.put(day.toString(), dayPoint(day.toString(), 0, 0));
            issued.put(day.toString(), dayPoint(day.toString(), 0, 0));
        }
        jdbcTemplate.query(
                "SELECT collected_on, COUNT(*) AS n, IFNULL(SUM(amount),0) AS amt FROM loan_collections "
                        + "WHERE collected_on >= ? AND collected_on <= ? GROUP BY collected_on",
                (rs, i) -> {
                    Date on = rs.getDate("collected_on");
                    if (on == null) {
                        return null;
                    }
                    String key = on.toLocalDate().toString();
                    collected.put(key, dayPoint(key, rs.getInt("n"), moneyVal(rs.getBigDecimal("amt"))));
                    return key;
                },
                Date.valueOf(from),
                Date.valueOf(to)
        );
        jdbcTemplate.query(
                "SELECT issue_date, COUNT(*) AS n, IFNULL(SUM(loan_amount),0) AS amt FROM loans "
                        + "WHERE issue_date >= ? AND issue_date <= ? GROUP BY issue_date",
                (rs, i) -> {
                    Date on = rs.getDate("issue_date");
                    if (on == null) {
                        return null;
                    }
                    String key = on.toLocalDate().toString();
                    issued.put(key, dayPoint(key, rs.getInt("n"), moneyVal(rs.getBigDecimal("amt"))));
                    return key;
                },
                Date.valueOf(from),
                Date.valueOf(to)
        );
        data.setCollectionsByDay(new ArrayList<>(collected.values()));
        data.setIssuesByDay(new ArrayList<>(issued.values()));
        List<TrackerLoanData> book = tracker("", "");
        int open = 0;
        int closed = 0;
        int overdue = 0;
        int todayDue = 0;
        BigDecimal todayAmt = BigDecimal.ZERO;
        BigDecimal outstanding = BigDecimal.ZERO;
        BigDecimal bookPaid = BigDecimal.ZERO;
        List<DashboardDueRow> dues = new ArrayList<>();
        for (TrackerLoanData row : book) {
            bookPaid = bookPaid.add(BigDecimal.valueOf(row.getPaidAmount() == null ? 0 : row.getPaidAmount()));
            outstanding = outstanding.add(BigDecimal.valueOf(row.getRemaining() == null ? 0 : row.getRemaining()));
            if (Boolean.TRUE.equals(row.getClosed())) {
                closed++;
                continue;
            }
            open++;
            if ("OVERDUE".equals(row.getStatus())) {
                overdue++;
            }
            if (Boolean.TRUE.equals(row.getTodayDue())) {
                todayDue++;
                todayAmt = todayAmt.add(BigDecimal.valueOf(row.getCurrentBalance() == null ? 0 : row.getCurrentBalance()));
                DashboardDueRow due = new DashboardDueRow();
                due.setId(row.getId());
                due.setBorrowerId(row.getBorrowerId());
                due.setLoanNo(row.getLoanNo());
                due.setBorrowerName(row.getBorrowerName());
                due.setPhone(row.getPhone());
                due.setScheduleLabel(row.getScheduleLabel());
                due.setDueAmount(row.getCurrentBalance());
                due.setRemaining(row.getRemaining());
                dues.add(due);
            }
        }
        dues.sort(Comparator.comparing(DashboardDueRow::getBorrowerName, Comparator.nullsLast(String::compareToIgnoreCase)));
        if (dues.size() > 8) {
            dues = new ArrayList<>(dues.subList(0, 8));
        }
        data.setOpenLoans(open);
        data.setClosedLoans(closed);
        data.setOverdueLoans(overdue);
        data.setTodayDueCount(todayDue);
        data.setTodayDueAmount(todayAmt.setScale(2, RoundingMode.HALF_UP).doubleValue());
        data.setOutstanding(outstanding.setScale(2, RoundingMode.HALF_UP).doubleValue());
        data.setBookPaid(bookPaid.setScale(2, RoundingMode.HALF_UP).doubleValue());
        data.setTodayDues(dues);
        List<CollectionRow> recent = paymentHistory("", null, from.toString(), to.toString());
        if (recent.size() > 8) {
            recent = new ArrayList<>(recent.subList(0, 8));
        }
        data.setRecentPayments(recent);
        return data;
    }

    private DashboardDayPoint dayPoint(String date, int count, double amount) {
        DashboardDayPoint point = new DashboardDayPoint();
        point.setDate(date);
        point.setCount(count);
        point.setAmount(amount);
        return point;
    }

    private TrackerLoanData mapTrackerRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        TrackerLoanData row = new TrackerLoanData();
        row.setId(rs.getLong("id"));
        row.setLoanNo(rs.getString("loan_no"));
        long borrowerId = rs.getLong("borrower_id");
        row.setBorrowerId(rs.wasNull() ? null : borrowerId);
        row.setBorrowerName(rs.getString("borrower_name"));
        row.setPhone(rs.getString("phone"));
        row.setAddress(rs.getString("address"));
        row.setCollectionType(nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT));
        int day = rs.getInt("collection_day");
        row.setCollectionDay(rs.wasNull() ? null : day);
        row.setLoanAmount(moneyVal(rs.getBigDecimal("loan_amount")));
        row.setSavingAmount(moneyVal(rs.getBigDecimal("saving_amount")));
        row.setSavingCollected(moneyVal(rs.getBigDecimal("saving_collected")));
        row.setBorrowerSavingTotal(moneyVal(rs.getBigDecimal("borrower_saving_total")));
        row.setInstallmentAmount(moneyVal(rs.getBigDecimal("installment_amount")));
        row.setInstallmentCount(rs.getInt("installment_count"));
        row.setTotalAmount(moneyVal(rs.getBigDecimal("total_amount")));
        Date issue = rs.getDate("issue_date");
        row.setIssueDate(issue == null ? null : issue.toLocalDate().toString());
        Date emiStart = rs.getDate("emi_start_date");
        row.setEmiStartDate(emiStart == null
                ? row.getIssueDate()
                : emiStart.toLocalDate().toString());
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
                "SELECT l.id, IFNULL(l.loan_no,'') AS loan_no, l.borrower_id, l.borrower_name, l.phone, IFNULL(l.address,'') AS address, "
                        + "IFNULL(l.id_type,'') AS id_type, IFNULL(l.id_no,'') AS id_no, "
                        + "IFNULL(l.nominee_name,'') AS nominee_name, IFNULL(l.nominee_phone,'') AS nominee_phone, "
                        + "IFNULL(l.nominee_relation,'') AS nominee_relation, "
                        + "IFNULL(l.nominee_address,'') AS nominee_address, IFNULL(l.notes,'') AS notes, "
                        + "l.loan_amount, IFNULL(l.saving_amount,0) AS saving_amount, l.collection_type, l.collection_day, l.installment_count, "
                        + "l.installment_amount, l.total_amount, l.issue_date, "
                        + "IFNULL(l.emi_start_date, l.issue_date) AS emi_start_date, "
                        + "(SELECT COUNT(*) FROM loan_collections c WHERE c.loan_id = l.id) AS paid_count, "
                        + "IFNULL((SELECT SUM(c.amount) FROM loan_collections c WHERE c.loan_id = l.id), 0) AS paid_amount, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.loan_id = l.id), 0) AS saving_collected, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.borrower_id = l.borrower_id), 0) AS borrower_saving_total "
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
                    row.setLoanNo(rs.getString("loan_no"));
                    row.setBorrowerName(rs.getString("borrower_name"));
                    row.setPhone(rs.getString("phone"));
                    row.setAddress(rs.getString("address"));
                    row.setIdType(rs.getString("id_type"));
                    row.setIdNo(rs.getString("id_no"));
                    row.setNomineeName(rs.getString("nominee_name"));
                    row.setNomineePhone(rs.getString("nominee_phone"));
                    row.setNomineeRelation(rs.getString("nominee_relation"));
                    row.setNomineeAddress(rs.getString("nominee_address"));
                    row.setNotes(rs.getString("notes"));
                    row.setCollectionType(nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT));
                    int day = rs.getInt("collection_day");
                    row.setCollectionDay(rs.wasNull() ? null : day);
                    row.setLoanAmount(moneyVal(rs.getBigDecimal("loan_amount")));
                    row.setSavingAmount(moneyVal(rs.getBigDecimal("saving_amount")));
                    row.setSavingCollected(moneyVal(rs.getBigDecimal("saving_collected")));
                    row.setBorrowerSavingTotal(moneyVal(rs.getBigDecimal("borrower_saving_total")));
                    row.setInstallmentAmount(moneyVal(rs.getBigDecimal("installment_amount")));
                    row.setInstallmentCount(rs.getInt("installment_count"));
                    row.setTotalAmount(moneyVal(rs.getBigDecimal("total_amount")));
                    Date issue = rs.getDate("issue_date");
                    row.setIssueDate(issue == null ? null : issue.toLocalDate().toString());
                    Date emiStart = rs.getDate("emi_start_date");
                    row.setEmiStartDate(emiStart == null
                            ? row.getIssueDate()
                            : emiStart.toLocalDate().toString());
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
        Double savingTotal = loans.isEmpty() ? 0d : loans.get(0).getBorrowerSavingTotal();
        report.setTotalSaving(savingTotal == null ? 0d : savingTotal);
        return report;
    }

    private List<CollectionRow> collectionsOldestFirst(long loanId) {
        List<Map<String, Object>> loanRows = jdbcTemplate.queryForList(
                "SELECT installment_amount, installment_count, IFNULL(loan_no,'') AS loan_no FROM loans WHERE id = ?",
                loanId
        );
        BigDecimal emi = loanRows.isEmpty() ? BigDecimal.ZERO : decimal(loanRows.get(0).get("installment_amount"));
        int count = 0;
        if (!loanRows.isEmpty() && loanRows.get(0).get("installment_count") instanceof Number n) {
            count = n.intValue();
        }
        String loanNo = loanRows.isEmpty() ? "" : nz(loanRows.get(0).get("loan_no") == null ? null : loanRows.get(0).get("loan_no").toString());
        List<CollectionRow> rows = jdbcTemplate.query(
                "SELECT c.id, c.amount, c.collected_on, IFNULL(c.notes,'') AS notes, "
                        + "IFNULL(c.pay_mode,'CASH') AS pay_mode, c.bank_id, IFNULL(b.name,'') AS bank_name, "
                        + "IFNULL(c.credit_pay_mode,'') AS credit_pay_mode, c.credit_bank_id, IFNULL(cb.name,'') AS credit_bank_name, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.collection_id = c.id), 0) AS saving_amount "
                        + "FROM loan_collections c LEFT JOIN acc_banks b ON b.id = c.bank_id "
                        + "LEFT JOIN acc_banks cb ON cb.id = c.credit_bank_id "
                        + "WHERE c.loan_id = ? ORDER BY c.collected_on ASC, c.id ASC",
                (rs, i) -> {
                    CollectionRow row = new CollectionRow();
                    row.setId(rs.getLong("id"));
                    row.setLoanId(loanId);
                    row.setLoanNo(loanNo);
                    row.setAmount(moneyVal(rs.getBigDecimal("amount")));
                    row.setSavingAmount(moneyVal(rs.getBigDecimal("saving_amount")));
                    Date on = rs.getDate("collected_on");
                    row.setCollectedOn(on == null ? null : on.toLocalDate().toString());
                    row.setNotes(rs.getString("notes"));
                    applyPayMode(row, rs);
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

    public List<CollectionRow> paymentHistory(String term, Long borrowerId, String fromValue, String toValue) {
        String q = nz(term).trim();
        StringBuilder sql = new StringBuilder(
                "SELECT c.id, c.loan_id, IFNULL(l.loan_no,'') AS loan_no, c.amount, "
                        + "IFNULL((SELECT SUM(s.amount) FROM borrower_savings s WHERE s.collection_id = c.id), 0) AS saving_amount, "
                        + "c.collected_on, IFNULL(c.notes,'') AS notes, "
                        + "IFNULL(c.pay_mode,'CASH') AS pay_mode, c.bank_id, IFNULL(b.name,'') AS bank_name, "
                        + "IFNULL(c.credit_pay_mode,'') AS credit_pay_mode, c.credit_bank_id, IFNULL(cb.name,'') AS credit_bank_name, "
                        + "l.borrower_id, l.borrower_name, l.phone, l.installment_amount, l.installment_count, "
                        + "l.collection_type, l.collection_day "
                        + "FROM loan_collections c JOIN loans l ON l.id = c.loan_id "
                        + "LEFT JOIN acc_banks b ON b.id = c.bank_id "
                        + "LEFT JOIN acc_banks cb ON cb.id = c.credit_bank_id WHERE 1=1"
        );
        List<Object> args = new ArrayList<>();
        if (borrowerId != null && borrowerId > 0) {
            sql.append(" AND l.borrower_id = ?");
            args.add(borrowerId);
        }
        if (!nz(fromValue).isBlank()) {
            LocalDate from = parseRangeDate(fromValue, "From date is required", "Invalid from date");
            sql.append(" AND c.collected_on >= ?");
            args.add(Date.valueOf(from));
        }
        if (!nz(toValue).isBlank()) {
            LocalDate to = parseRangeDate(toValue, "To date is required", "Invalid to date");
            sql.append(" AND c.collected_on <= ?");
            args.add(Date.valueOf(to));
        }
        appendNamePhoneLoanSearch(sql, args, q, "l");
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
                    row.setLoanNo(rs.getString("loan_no"));
                    row.setBorrowerId(rs.getLong("borrower_id"));
                    row.setBorrowerName(rs.getString("borrower_name"));
                    row.setPhone(rs.getString("phone"));
                    String type = nz(rs.getString("collection_type")).toLowerCase(Locale.ROOT);
                    int day = rs.getInt("collection_day");
                    row.setScheduleLabel(scheduleLabel(type, rs.wasNull() ? null : day));
                    row.setAmount(moneyVal(rs.getBigDecimal("amount")));
                    row.setSavingAmount(moneyVal(rs.getBigDecimal("saving_amount")));
                    Date on = rs.getDate("collected_on");
                    row.setCollectedOn(on == null ? null : on.toLocalDate().toString());
                    row.setNotes(rs.getString("notes"));
                    applyPayMode(row, rs);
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
        BigDecimal saving = moneyNonNeg(request.getSavingAmount());
        BigDecimal useSaving = moneyNonNeg(request.getUseSavingAmount());
        if (useSaving.compareTo(amount) > 0) {
            throw new RuntimeException("Saving used cannot be more than collection amount");
        }
        long borrowerId = 0;
        Object rawBorrowerId = loan.get("borrower_id");
        if (rawBorrowerId instanceof Number n) {
            borrowerId = n.longValue();
        }
        if (useSaving.compareTo(BigDecimal.ZERO) > 0) {
            if (borrowerId <= 0) {
                throw new RuntimeException("Borrower not found for saving");
            }
            BigDecimal available = savingBalance(borrowerId);
            if (useSaving.compareTo(available) > 0) {
                throw new RuntimeException("Saving balance is only ₹" + available.toPlainString());
            }
        }
        BigDecimal cashIn = amount.add(saving).subtract(useSaving);
        if (cashIn.compareTo(BigDecimal.ZERO) < 0) {
            throw new RuntimeException("Cash / bank in cannot be negative");
        }
        String payMode = "BANK".equalsIgnoreCase(nz(request.getPayMode())) ? "BANK" : "CASH";
        Long requestedBankId = request.getBankId();
        if ("BANK".equals(payMode) && (requestedBankId == null || requestedBankId <= 0)
                && (cashIn.compareTo(BigDecimal.ZERO) > 0 || useSaving.compareTo(BigDecimal.ZERO) > 0)) {
            throw new RuntimeException("Select debit bank");
        }
        if (cashIn.compareTo(BigDecimal.ZERO) == 0 && useSaving.compareTo(BigDecimal.ZERO) == 0) {
            payMode = "CASH";
            requestedBankId = null;
        }
        final String collectPayMode = payMode;
        final Long bankId = "CASH".equals(collectPayMode) ? null : requestedBankId;
        final String creditPayMode;
        final Long creditBankId;
        if (useSaving.compareTo(BigDecimal.ZERO) > 0) {
            creditPayMode = "BANK".equalsIgnoreCase(nz(request.getCreditPayMode())) ? "BANK" : "CASH";
            Long requestedCreditBankId = request.getCreditBankId();
            if ("BANK".equals(creditPayMode) && (requestedCreditBankId == null || requestedCreditBankId <= 0)) {
                throw new RuntimeException("Select credit bank");
            }
            creditBankId = "CASH".equals(creditPayMode) ? null : requestedCreditBankId;
        } else {
            creditPayMode = null;
            creditBankId = null;
        }
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO loan_collections (loan_id, amount, collected_on, notes, uid, pay_mode, bank_id, credit_pay_mode, credit_bank_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
            ps.setString(6, collectPayMode);
            if (bankId == null) {
                ps.setObject(7, null);
            } else {
                ps.setLong(7, bankId);
            }
            ps.setString(8, creditPayMode);
            if (creditBankId == null) {
                ps.setObject(9, null);
            } else {
                ps.setLong(9, creditBankId);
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
        final long collectionId = id;
        String borrower = nz(String.valueOf(loan.get("borrower_name") == null ? "" : loan.get("borrower_name")));
        String loanNo = nz(String.valueOf(loan.get("loan_no") == null ? "" : loan.get("loan_no")));
        try {
            List<Map<String, Object>> names = jdbcTemplate.queryForList(
                    "SELECT borrower_name, IFNULL(loan_no,'') AS loan_no FROM loans WHERE id = ?",
                    loanId
            );
            if (!names.isEmpty()) {
                borrower = nz(String.valueOf(names.get(0).get("borrower_name")));
                loanNo = nz(String.valueOf(names.get(0).get("loan_no")));
            }
        } catch (Exception ignored) {
            // name is optional on the voucher
        }
        if (saving.compareTo(BigDecimal.ZERO) > 0 || useSaving.compareTo(BigDecimal.ZERO) > 0) {
            if (borrowerId <= 0) {
                throw new RuntimeException("Borrower not found for saving");
            }
        }
        if (saving.compareTo(BigDecimal.ZERO) > 0) {
            insertSavingRow(borrowerId, loanId, collectionId, saving, collectedOn, uid);
        }
        if (useSaving.compareTo(BigDecimal.ZERO) > 0) {
            insertSavingRow(borrowerId, loanId, collectionId, useSaving.negate(), collectedOn, uid);
        }
        accountService.postCollection(collectionId, borrower, loanNo, amount, collectedOn, collectPayMode, bankId,
                notes, saving, useSaving, creditPayMode, creditBankId);
        BigDecimal nextRemaining = remaining.subtract(amount).setScale(2, RoundingMode.HALF_UP);
        CollectResult result = new CollectResult();
        result.setId(collectionId);
        result.setLoanId(loanId);
        result.setAmount(amount.doubleValue());
        result.setSavingAmount(saving.doubleValue());
        result.setRemaining(Math.max(0, nextRemaining.doubleValue()));
        result.setPaidCount(completedInstallments(paid.add(amount), decimal(loan.get("installment_amount")), countOf(loan.get("installment_count"))));
        result.setClosed(nextRemaining.compareTo(BigDecimal.ZERO) <= 0);
        return result;
    }

    @Transactional
    public CollectResult cancelCollection(long collectionId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, loan_id, amount FROM loan_collections WHERE id = ?",
                collectionId
        );
        if (rows.isEmpty()) {
            throw new RuntimeException("Collection not found");
        }
        long loanId = ((Number) rows.get(0).get("loan_id")).longValue();
        Map<String, Object> loan = requireLoan(loanId);
        accountService.reverseCollection(collectionId);
        jdbcTemplate.update("DELETE FROM borrower_savings WHERE collection_id = ?", collectionId);
        int deleted = jdbcTemplate.update("DELETE FROM loan_collections WHERE id = ?", collectionId);
        if (deleted <= 0) {
            throw new RuntimeException("Could not cancel this collection");
        }
        BigDecimal total = decimal(loan.get("total_amount"));
        BigDecimal paid = paidAmount(loanId);
        BigDecimal remaining = total.subtract(paid).setScale(2, RoundingMode.HALF_UP);
        CollectResult result = new CollectResult();
        result.setId(collectionId);
        result.setLoanId(loanId);
        result.setAmount(moneyVal(decimal(rows.get(0).get("amount"))));
        result.setRemaining(Math.max(0, remaining.doubleValue()));
        result.setPaidCount(completedInstallments(paid, decimal(loan.get("installment_amount")), countOf(loan.get("installment_count"))));
        result.setClosed(remaining.compareTo(BigDecimal.ZERO) <= 0);
        return result;
    }

    @Transactional
    public Map<String, Object> cancelLoan(long loanId) {
        requireLoan(loanId);
        List<Long> collectionIds = jdbcTemplate.query(
                "SELECT id FROM loan_collections WHERE loan_id = ?",
                (rs, i) -> rs.getLong(1),
                loanId
        );
        for (Long collectionId : collectionIds) {
            accountService.reverseCollection(collectionId);
        }
        jdbcTemplate.update("DELETE FROM borrower_savings WHERE loan_id = ?", loanId);
        jdbcTemplate.update("DELETE FROM loan_collections WHERE loan_id = ?", loanId);
        loanDocumentService.deleteAll(loanId);
        int deleted = jdbcTemplate.update("DELETE FROM loans WHERE id = ?", loanId);
        if (deleted <= 0) {
            throw new RuntimeException("Could not cancel this loan");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", loanId);
        result.put("cancelled", true);
        return result;
    }

    private Map<String, Object> requireLoan(long loanId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, borrower_id, borrower_name, IFNULL(loan_no,'') AS loan_no, total_amount, installment_amount, installment_count, IFNULL(saving_amount,0) AS saving_amount FROM loans WHERE id = ?",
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
        LocalDate emiStart = emiStartOf(row, today);
        int dueIndex = Math.min(completed, Math.max(0, count - 1));
        LocalDate nextDue = nextDueDate(emiStart, row.getCollectionType(), row.getCollectionDay(), closed ? Math.max(0, count - 1) : dueIndex);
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

    private LocalDate emiStartOf(TrackerLoanData row, LocalDate today) {
        if (row.getEmiStartDate() != null && !row.getEmiStartDate().isBlank()) {
            return LocalDate.parse(row.getEmiStartDate());
        }
        if (row.getIssueDate() != null && !row.getIssueDate().isBlank()) {
            return LocalDate.parse(row.getIssueDate());
        }
        return today;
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

    private String normalizeNomineeRelation(String value) {
        String key = nz(value).trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        String label = NOMINEE_RELATIONS.get(key);
        if (label == null) {
            throw new RuntimeException("Choose nominee relation");
        }
        return label;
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

    public SavingLedgerData savingLedger(long borrowerId) {
        List<Map<String, Object>> people = jdbcTemplate.queryForList(
                "SELECT id, name, phone FROM borrowers WHERE id = ?",
                borrowerId
        );
        if (people.isEmpty()) {
            throw new RuntimeException("Customer not found");
        }
        SavingLedgerData data = new SavingLedgerData();
        data.setBorrowerId(borrowerId);
        data.setName(String.valueOf(people.get(0).get("name")));
        data.setPhone(String.valueOf(people.get(0).get("phone")));
        List<SavingEntryData> items = jdbcTemplate.query(
                "SELECT s.id, s.loan_id, IFNULL(l.loan_no,'') AS loan_no, s.collection_id, s.amount, s.collected_on "
                        + "FROM borrower_savings s LEFT JOIN loans l ON l.id = s.loan_id "
                        + "WHERE s.borrower_id = ? ORDER BY s.collected_on DESC, s.id DESC",
                (rs, i) -> {
                    SavingEntryData row = new SavingEntryData();
                    row.setId(rs.getLong("id"));
                    long loanId = rs.getLong("loan_id");
                    row.setLoanId(rs.wasNull() ? null : loanId);
                    row.setLoanNo(rs.getString("loan_no"));
                    long collectionId = rs.getLong("collection_id");
                    row.setCollectionId(rs.wasNull() ? null : collectionId);
                    BigDecimal amt = decimal(rs.getBigDecimal("amount"));
                    row.setAmount(moneyVal(amt.abs()));
                    if (amt.compareTo(BigDecimal.ZERO) < 0) {
                        row.setKind(row.getCollectionId() != null && row.getCollectionId() > 0 ? "USE" : "RETURN");
                    } else {
                        row.setKind("COLLECT");
                    }
                    Date on = rs.getDate("collected_on");
                    row.setCollectedOn(on == null ? null : on.toLocalDate().toString());
                    return row;
                },
                borrowerId
        );
        data.setItems(items);
        data.setEntries(items.size());
        data.setTotal(moneyVal(savingBalance(borrowerId)));
        return data;
    }

    @Transactional
    public SavingLedgerData settleSaving(long borrowerId, CollectRequest request) {
        SavingLedgerData current = savingLedger(borrowerId);
        BigDecimal balance = decimal(BigDecimal.valueOf(current.getTotal() == null ? 0 : current.getTotal()));
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("No saving balance to return");
        }
        BigDecimal amount = money(request.getAmount(), "Enter how much to return");
        if (amount.compareTo(balance) > 0) {
            throw new RuntimeException("Return cannot be more than saving balance ₹" + balance.toPlainString());
        }
        LocalDate collectedOn = parseCollectDate(request.getCollectedOn());
        String notes = nz(request.getNotes()).trim();
        String payMode = "BANK".equalsIgnoreCase(nz(request.getPayMode())) ? "BANK" : "CASH";
        Long requestedBankId = request.getBankId();
        if ("BANK".equals(payMode) && (requestedBankId == null || requestedBankId <= 0)) {
            throw new RuntimeException("Select a bank");
        }
        final Long bankId = "CASH".equals(payMode) ? null : requestedBankId;
        Long latestLoan = jdbcTemplate.query(
                "SELECT id FROM loans WHERE borrower_id = ? ORDER BY id DESC LIMIT 1",
                rs -> rs.next() ? rs.getLong(1) : null,
                borrowerId
        );
        final Long loanId = latestLoan;
        Long uid = currentUserId();
        final Long saveUid = uid;
        BigDecimal posted = amount.negate();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO borrower_savings (borrower_id, loan_id, collection_id, amount, collected_on, uid) "
                            + "VALUES (?, ?, NULL, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setLong(1, borrowerId);
            if (loanId == null) {
                ps.setObject(2, null);
            } else {
                ps.setLong(2, loanId);
            }
            ps.setBigDecimal(3, posted);
            ps.setDate(4, Date.valueOf(collectedOn));
            if (saveUid == null) {
                ps.setObject(5, null);
            } else {
                ps.setLong(5, saveUid);
            }
            return ps;
        }, keys);
        long id = generatedId(keys);
        if (id <= 0) {
            Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
            id = last == null ? 0 : last;
        }
        if (id <= 0) {
            throw new RuntimeException("Failed to save return");
        }
        accountService.postSavingReturn(id, current.getName(), amount, collectedOn, payMode, bankId, notes);
        return savingLedger(borrowerId);
    }

    private void insertSavingRow(long borrowerId, long loanId, long collectionId, BigDecimal amount,
                                 LocalDate collectedOn, Long uid) {
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO borrower_savings (borrower_id, loan_id, collection_id, amount, collected_on, uid) "
                            + "VALUES (?, ?, ?, ?, ?, ?)"
            );
            ps.setLong(1, borrowerId);
            ps.setLong(2, loanId);
            ps.setLong(3, collectionId);
            ps.setBigDecimal(4, amount);
            ps.setDate(5, Date.valueOf(collectedOn));
            if (uid == null) {
                ps.setObject(6, null);
            } else {
                ps.setLong(6, uid);
            }
            return ps;
        });
    }

    private BigDecimal savingBalance(long borrowerId) {
        BigDecimal total = jdbcTemplate.query(
                "SELECT IFNULL(SUM(amount), 0) FROM borrower_savings WHERE borrower_id = ?",
                rs -> rs.next() ? rs.getBigDecimal(1) : BigDecimal.ZERO,
                borrowerId
        );
        return decimal(total).setScale(2, RoundingMode.HALF_UP);
    }

    public List<SavingCustomerData> savingCustomers() {
        return jdbcTemplate.query(
                "SELECT b.id, b.name, b.phone, IFNULL(SUM(s.amount),0) AS total, COUNT(s.id) AS entries "
                        + "FROM borrower_savings s JOIN borrowers b ON b.id = s.borrower_id "
                        + "GROUP BY b.id, b.name, b.phone "
                        + "ORDER BY SUM(s.amount) DESC, b.name, b.id",
                (rs, i) -> {
                    SavingCustomerData row = new SavingCustomerData();
                    row.setBorrowerId(rs.getLong("id"));
                    row.setName(rs.getString("name"));
                    row.setPhone(rs.getString("phone"));
                    row.setTotal(moneyVal(rs.getBigDecimal("total")));
                    row.setEntries(rs.getInt("entries"));
                    return row;
                }
        );
    }

    private BigDecimal moneyNonNeg(Double value) {
        if (value == null || Double.isNaN(value) || value <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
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

    private void ensureSavingSettleColumns() {
        try {
            jdbcTemplate.execute("ALTER TABLE borrower_savings MODIFY collection_id INT NULL");
        } catch (Exception ex) {
            log.warn("Could not relax borrower_savings.collection_id: {}", ex.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE borrower_savings MODIFY loan_id INT NULL");
        } catch (Exception ex) {
            log.warn("Could not relax borrower_savings.loan_id: {}", ex.getMessage());
        }
    }

    private void ensureCollectionPayColumns() {
        ensureColumn("loan_collections", "pay_mode", "VARCHAR(16) DEFAULT 'CASH'");
        ensureColumn("loan_collections", "bank_id", "INT NULL");
        ensureColumn("loan_collections", "credit_pay_mode", "VARCHAR(16) DEFAULT NULL");
        ensureColumn("loan_collections", "credit_bank_id", "INT NULL");
    }

    private void applyPayMode(CollectionRow row, ResultSet rs) throws SQLException {
        row.setPayMode(rs.getString("pay_mode"));
        long bank = rs.getLong("bank_id");
        row.setBankId(rs.wasNull() ? null : bank);
        row.setBankName(rs.getString("bank_name"));
        String credit = rs.getString("credit_pay_mode");
        row.setCreditPayMode(credit == null || credit.isBlank() ? null : credit);
        long creditBank = rs.getLong("credit_bank_id");
        row.setCreditBankId(rs.wasNull() ? null : creditBank);
        row.setCreditBankName(rs.getString("credit_bank_name"));
        row.setPaidIn(paidInOf(row));
    }

    private String paidInOf(CollectionRow row) {
        String debit = nz(row.getPayMode()).toUpperCase(Locale.ROOT);
        if (debit.isBlank()) {
            debit = "CASH";
        }
        String credit = nz(row.getCreditPayMode()).toUpperCase(Locale.ROOT);
        boolean debitBank = "BANK".equals(debit);
        boolean creditBank = "BANK".equals(credit);
        LinkedHashSet<String> names = new LinkedHashSet<>();
        if (debitBank && !nz(row.getBankName()).isBlank()) {
            names.add(row.getBankName().trim());
        }
        if (creditBank && !nz(row.getCreditBankName()).isBlank()) {
            names.add(row.getCreditBankName().trim());
        }
        String banks = String.join(" · ", names);
        if (!credit.isBlank() && debitBank != creditBank) {
            return banks.isBlank() ? "Cash and Bank" : "Cash and Bank · " + banks;
        }
        if (debitBank || creditBank) {
            return banks.isBlank() ? "Bank" : "Bank · " + banks;
        }
        return "Cash";
    }

    private void ensureColumn(String table, String column, String definition) {
        try {
            Integer n = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                            + "AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    Integer.class,
                    table,
                    column
            );
            if (n == null || n == 0) {
                jdbcTemplate.execute("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition);
            }
        } catch (Exception ex) {
            log.warn("Could not add {}.{}: {}", table, column, ex.getMessage());
        }
    }

    private void ensureLoanNoColumn() {
        try {
            Integer n = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                            + "AND TABLE_NAME = 'loans' AND COLUMN_NAME = 'loan_no'",
                    Integer.class
            );
            if (n == null || n == 0) {
                jdbcTemplate.execute("ALTER TABLE loans ADD COLUMN loan_no VARCHAR(32) NULL AFTER id");
            }
        } catch (Exception ex) {
            log.warn("Could not add loan_no column: {}", ex.getMessage());
        }
        try {
            jdbcTemplate.execute(
                    "UPDATE loans SET loan_no = CONCAT('" + LOAN_NO_PREFIX + "', LPAD(id, 3, '0')) "
                            + "WHERE loan_no IS NULL OR TRIM(loan_no) = ''"
            );
        } catch (Exception ex) {
            log.warn("Could not backfill loan_no: {}", ex.getMessage());
        }
        try {
            jdbcTemplate.execute("CREATE UNIQUE INDEX uk_loan_no ON loans (loan_no)");
        } catch (Exception ex) {
            /* already exists */
        }
    }

    private String nextLoanNo() {
        for (int attempt = 0; attempt < 8; attempt++) {
            Integer max = jdbcTemplate.queryForObject(
                    "SELECT MAX(CAST(SUBSTRING(loan_no, " + (LOAN_NO_PREFIX.length() + 1) + ") AS UNSIGNED)) "
                            + "FROM loans WHERE loan_no REGEXP '^" + LOAN_NO_PREFIX + "[0-9]+$'",
                    Integer.class
            );
            int n = (max == null ? 0 : max) + 1 + attempt;
            String code = LOAN_NO_PREFIX + String.format("%03d", n);
            Integer taken = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM loans WHERE loan_no = ?",
                    Integer.class,
                    code
            );
            if (taken == null || taken == 0) {
                return code;
            }
        }
        throw new RuntimeException("Could not generate loan ID");
    }

    private void appendNamePhoneLoanSearch(StringBuilder sql, List<Object> args, String q, String alias) {
        if (q == null || q.trim().isEmpty()) {
            return;
        }
        String like = "%" + q.trim() + "%";
        sql.append(" AND (").append(alias).append(".borrower_name LIKE ? OR ")
                .append(alias).append(".phone LIKE ? OR IFNULL(").append(alias).append(".loan_no,'') LIKE ?");
        args.add(like);
        args.add(like);
        args.add(like);
        String digits = q.replaceAll("\\D", "");
        if (!digits.isEmpty()) {
            sql.append(" OR CAST(").append(alias).append(".id AS CHAR) LIKE ?");
            args.add("%" + digits + "%");
        }
        sql.append(")");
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
