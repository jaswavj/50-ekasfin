package com.billing.account;

import com.billing.account.dto.AccountVoucherRequest;
import com.billing.account.dto.BankData;
import com.billing.account.dto.BookLine;
import com.billing.account.dto.BookReport;
import com.billing.account.dto.DayEndData;
import com.billing.account.dto.LedgerAccount;
import com.billing.account.dto.SaveBankRequest;
import com.billing.data.AppUser;
import com.billing.filters.AppContext;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountService {

    public static final String CASH = "CASH";
    public static final String BANK = "BANK";
    public static final String COLLECTION = "COLLECTION";
    public static final String SAVING = "SAVING";
    public static final String EXPENSE = "EXPENSE";
    public static final String OPENING = "OPENING";

    private final JdbcTemplate jdbcTemplate;

    @PostConstruct
    public void init() {
        try {
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS acc_banks ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "name VARCHAR(120) NOT NULL, "
                            + "account_no VARCHAR(64) DEFAULT NULL, "
                            + "ifsc VARCHAR(32) DEFAULT NULL, "
                            + "branch_name VARCHAR(120) DEFAULT NULL, "
                            + "opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "opening_date DATE DEFAULT NULL, "
                            + "is_active INT NOT NULL DEFAULT 1, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS acc_vouchers ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "voucher_no VARCHAR(32) NOT NULL, "
                            + "voucher_date DATE NOT NULL, "
                            + "voucher_type VARCHAR(24) NOT NULL, "
                            + "amount DECIMAL(12,2) NOT NULL, "
                            + "narration VARCHAR(500) DEFAULT NULL, "
                            + "head VARCHAR(80) DEFAULT NULL, "
                            + "pay_mode VARCHAR(16) DEFAULT NULL, "
                            + "bank_id INT NULL, "
                            + "bank_id_to INT NULL, "
                            + "ref_type VARCHAR(32) DEFAULT NULL, "
                            + "ref_id INT NULL, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "created_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_acc_vch_date (voucher_date), "
                            + "KEY idx_acc_vch_ref (ref_type, ref_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS acc_entries ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "voucher_id INT NOT NULL, "
                            + "account_code VARCHAR(24) NOT NULL, "
                            + "bank_id INT NULL, "
                            + "particular VARCHAR(255) DEFAULT NULL, "
                            + "debit DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "credit DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "branch_id INT DEFAULT NULL, "
                            + "PRIMARY KEY (id), "
                            + "KEY idx_acc_ent_vch (voucher_id), "
                            + "KEY idx_acc_ent_ac (account_code, bank_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS acc_day_end ("
                            + "id INT UNSIGNED NOT NULL AUTO_INCREMENT, "
                            + "close_date DATE NOT NULL, "
                            + "opening_cash DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "cash_in DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "cash_out DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "closing_cash DECIMAL(12,2) NOT NULL DEFAULT 0, "
                            + "uid INT NULL, "
                            + "branch_id INT DEFAULT NULL, "
                            + "closed_at DATETIME DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (id), "
                            + "UNIQUE KEY uk_acc_day (close_date, branch_id)"
                            + ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        } catch (Exception ex) {
            log.warn("Could not ensure account tables: {}", ex.getMessage());
        }
    }

    public void assertOpen(LocalDate date) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM acc_day_end WHERE close_date = ?",
                Integer.class,
                Date.valueOf(date)
        );
        if (n != null && n > 0) {
            throw new RuntimeException("Accounts are closed for " + date + ". Day end already done.");
        }
    }

    public List<BankData> banks(boolean activeOnly) {
        String sql = "SELECT id, name, IFNULL(account_no,'') AS account_no, IFNULL(ifsc,'') AS ifsc, "
                + "IFNULL(branch_name,'') AS branch_name, opening_balance, opening_date, is_active "
                + "FROM acc_banks";
        if (activeOnly) {
            sql += " WHERE is_active = 1";
        }
        sql += " ORDER BY name";
        List<BankData> rows = jdbcTemplate.query(sql, (rs, i) -> {
            BankData row = new BankData();
            row.setId(rs.getLong("id"));
            row.setName(rs.getString("name"));
            row.setAccountNo(rs.getString("account_no"));
            row.setIfsc(rs.getString("ifsc"));
            row.setBranchName(rs.getString("branch_name"));
            row.setOpeningBalance(moneyVal(rs.getBigDecimal("opening_balance")));
            Date on = rs.getDate("opening_date");
            row.setOpeningDate(on == null ? null : on.toLocalDate().toString());
            row.setActive(rs.getInt("is_active") == 1);
            return row;
        });
        for (BankData row : rows) {
            row.setBalance(moneyVal(balance(BANK, row.getId(), null)));
        }
        return rows;
    }

    @Transactional
    public BankData saveBank(SaveBankRequest request) {
        String name = required(request.getName(), "Bank name is required");
        BigDecimal opening = money(request.getOpeningBalance());
        LocalDate openingDate = parseDate(request.getOpeningDate(), LocalDate.now());
        int active = request.getActive() == null || request.getActive() ? 1 : 0;
        Long id = request.getId();
        if (id != null && id > 0) {
            jdbcTemplate.update(
                    "UPDATE acc_banks SET name=?, account_no=?, ifsc=?, branch_name=?, is_active=? WHERE id=?",
                    name, nz(request.getAccountNo()), nz(request.getIfsc()), nz(request.getBranchName()), active, id
            );
            return banks(false).stream().filter(b -> id.equals(b.getId())).findFirst()
                    .orElseThrow(() -> new RuntimeException("Bank not found"));
        }
        KeyHolder keys = new GeneratedKeyHolder();
        Long uid = currentUserId();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO acc_banks (name, account_no, ifsc, branch_name, opening_balance, opening_date, is_active, uid) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, name);
            ps.setString(2, nz(request.getAccountNo()));
            ps.setString(3, nz(request.getIfsc()));
            ps.setString(4, nz(request.getBranchName()));
            ps.setBigDecimal(5, opening);
            ps.setDate(6, Date.valueOf(openingDate));
            ps.setInt(7, active);
            if (uid == null) {
                ps.setObject(8, null);
            } else {
                ps.setLong(8, uid);
            }
            return ps;
        }, keys);
        long bankId = generatedId(keys);
        if (opening.compareTo(BigDecimal.ZERO) > 0) {
            long vch = insertVoucher("OPENING", openingDate, opening, "Opening balance - " + name, "Opening",
                    "BANK", bankId, null, "BANK", bankId);
            insertEntry(vch, BANK, bankId, "Opening balance", opening, BigDecimal.ZERO);
            insertEntry(vch, OPENING, null, name, BigDecimal.ZERO, opening);
        }
        List<BankData> all = banks(false);
        return all.stream().filter(b -> b.getId() != null && b.getId().longValue() == bankId).findFirst()
                .orElseGet(() -> all.isEmpty() ? new BankData() : all.get(all.size() - 1));
    }

    @Transactional
    public void postCollection(long collectionId, String borrower, String loanNo, BigDecimal amount,
                               LocalDate date, String payMode, Long bankId, String notes, BigDecimal savingAmount,
                               BigDecimal useSavingAmount) {
        postCollection(collectionId, borrower, loanNo, amount, date, payMode, bankId, notes, savingAmount,
                useSavingAmount, null, null);
    }

    @Transactional
    public void postCollection(long collectionId, String borrower, String loanNo, BigDecimal amount,
                               LocalDate date, String payMode, Long bankId, String notes, BigDecimal savingAmount,
                               BigDecimal useSavingAmount, String creditPayMode, Long creditBankId) {
        assertOpen(date);
        BigDecimal save = decimal(savingAmount).max(BigDecimal.ZERO);
        BigDecimal useSave = decimal(useSavingAmount).max(BigDecimal.ZERO);
        BigDecimal cashIn = decimal(amount).add(save).subtract(useSave);
        if (cashIn.compareTo(BigDecimal.ZERO) < 0) {
            throw new RuntimeException("Cash / bank in cannot be negative");
        }
        boolean throughBooks = useSave.compareTo(BigDecimal.ZERO) > 0;
        String mode = (!throughBooks && cashIn.compareTo(BigDecimal.ZERO) == 0) ? "CASH" : normalizeMode(payMode);
        Long useBank = (!throughBooks && cashIn.compareTo(BigDecimal.ZERO) == 0) ? null : requireBankIfNeeded(mode, bankId);
        String creditMode = throughBooks ? normalizeMode(creditPayMode) : "CASH";
        Long creditBank = throughBooks ? requireBankIfNeeded(creditMode, creditBankId) : null;
        if (throughBooks) {
            boolean sameAccount = mode.equals(creditMode) && (
                    "CASH".equals(mode)
                            || (useBank != null && creditBank != null && useBank.longValue() == creditBank.longValue())
            );
            if (!sameAccount) {
                if ("BANK".equals(creditMode)) {
                    assertEnough(BANK, creditBank, useSave, "Credit bank balance");
                } else {
                    assertEnough(CASH, null, useSave, "Cash in hand");
                }
            }
        }
        String who = (loanNo == null || loanNo.isBlank() ? "" : loanNo + " · ") + nz(borrower);
        String narr = "Collection " + who + (nz(notes).isBlank() ? "" : " - " + notes.trim());
        if (save.compareTo(BigDecimal.ZERO) > 0) {
            narr = narr + " + saving ₹" + save.toPlainString();
        }
        if (useSave.compareTo(BigDecimal.ZERO) > 0) {
            narr = narr + " · from saving ₹" + useSave.toPlainString();
        }
        BigDecimal voucherAmt = decimal(amount).add(save);
        long vch = insertVoucher("COLLECTION", date, voucherAmt, narr, "Collection", mode, useBank,
                throughBooks ? creditBank : null, "COLLECTION", collectionId);
        if (cashIn.compareTo(BigDecimal.ZERO) > 0) {
            if ("BANK".equals(mode)) {
                insertEntry(vch, BANK, useBank, narr, cashIn, BigDecimal.ZERO);
            } else {
                insertEntry(vch, CASH, null, narr, cashIn, BigDecimal.ZERO);
            }
        }
        if (useSave.compareTo(BigDecimal.ZERO) > 0) {
            insertEntry(vch, SAVING, null, "EMI from saving " + who, useSave, BigDecimal.ZERO);
            String debitNarr = "Debit " + ("BANK".equals(mode) ? bankName(useBank) : "cash in hand") + " " + who;
            String creditNarr = "Credit " + ("BANK".equals(creditMode) ? bankName(creditBank) : "cash in hand") + " " + who;
            if ("BANK".equals(mode)) {
                insertEntry(vch, BANK, useBank, debitNarr, useSave, BigDecimal.ZERO);
            } else {
                insertEntry(vch, CASH, null, debitNarr, useSave, BigDecimal.ZERO);
            }
            if ("BANK".equals(creditMode)) {
                insertEntry(vch, BANK, creditBank, creditNarr, BigDecimal.ZERO, useSave);
            } else {
                insertEntry(vch, CASH, null, creditNarr, BigDecimal.ZERO, useSave);
            }
        }
        insertEntry(vch, COLLECTION, null, narr, BigDecimal.ZERO, amount);
        if (save.compareTo(BigDecimal.ZERO) > 0) {
            insertEntry(vch, SAVING, null, "Saving " + who, BigDecimal.ZERO, save);
        }
    }

    @Transactional
    public void reverseCollection(long collectionId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, voucher_date, amount FROM acc_vouchers WHERE ref_type = 'COLLECTION' AND ref_id = ?",
                collectionId
        );
        if (rows.isEmpty()) {
            return;
        }
        for (Map<String, Object> row : rows) {
            LocalDate date = toDate(row.get("voucher_date"));
            assertOpen(date);
            long oldId = ((Number) row.get("id")).longValue();
            reverseVoucher(oldId, date, "Cancel collection");
        }
    }

    @Transactional
    public void postSavingReturn(long savingId, String borrower, BigDecimal amount, LocalDate date,
                                 String payMode, Long bankId, String notes) {
        assertOpen(date);
        String mode = normalizeMode(payMode);
        Long useBank = requireBankIfNeeded(mode, bankId);
        BigDecimal out = decimal(amount);
        if (out.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Enter a valid return amount");
        }
        if ("BANK".equals(mode)) {
            assertEnough(BANK, useBank, out, "Bank balance");
        } else {
            assertEnough(CASH, null, out, "Cash in hand");
        }
        String who = nz(borrower);
        String narr = "Saving return " + who + (nz(notes).isBlank() ? "" : " - " + notes.trim());
        long vch = insertVoucher("SAVING", date, out, narr, "Saving return", mode, useBank, null,
                "SAVING_RETURN", savingId);
        insertEntry(vch, SAVING, null, narr, out, BigDecimal.ZERO);
        if ("BANK".equals(mode)) {
            insertEntry(vch, BANK, useBank, narr, BigDecimal.ZERO, out);
        } else {
            insertEntry(vch, CASH, null, narr, BigDecimal.ZERO, out);
        }
    }

    @Transactional
    public Map<String, Object> expense(AccountVoucherRequest request) {
        LocalDate date = parseDate(request.getDate(), LocalDate.now());
        assertOpen(date);
        BigDecimal amount = moneyRequired(request.getAmount());
        String mode = normalizeMode(request.getPayMode());
        Long bankId = requireBankIfNeeded(mode, request.getBankId());
        String head = required(request.getHead(), "Expense head is required");
        if ("BANK".equals(mode)) {
            assertEnough(BANK, bankId, amount, "Bank balance");
        } else {
            assertEnough(CASH, null, amount, "Cash in hand");
        }
        String narr = head + (nz(request.getNarration()).isBlank() ? "" : " - " + request.getNarration().trim());
        long vch = insertVoucher("EXPENSE", date, amount, narr, head, mode, bankId, null, "EXPENSE", null);
        insertEntry(vch, EXPENSE, null, narr, amount, BigDecimal.ZERO);
        if ("BANK".equals(mode)) {
            insertEntry(vch, BANK, bankId, narr, BigDecimal.ZERO, amount);
        } else {
            insertEntry(vch, CASH, null, narr, BigDecimal.ZERO, amount);
        }
        return Map.of("id", vch, "voucherNo", voucherNoOf(vch));
    }

    @Transactional
    public Map<String, Object> cashDeposit(AccountVoucherRequest request) {
        LocalDate date = parseDate(request.getDate(), LocalDate.now());
        assertOpen(date);
        BigDecimal amount = moneyRequired(request.getAmount());
        Long bankId = requireBank(request.getToBankId() != null ? request.getToBankId() : request.getBankId());
        assertEnough(CASH, null, amount, "Cash in hand");
        String bankName = bankName(bankId);
        String narr = "Cash deposited to " + bankName
                + (nz(request.getNarration()).isBlank() ? "" : " - " + request.getNarration().trim());
        long vch = insertVoucher("CASH_DEPOSIT", date, amount, narr, "Cash deposit", "CASH", bankId, bankId,
                "CASH_DEPOSIT", null);
        insertEntry(vch, BANK, bankId, narr, amount, BigDecimal.ZERO);
        insertEntry(vch, CASH, null, narr, BigDecimal.ZERO, amount);
        return Map.of("id", vch, "voucherNo", voucherNoOf(vch));
    }

    @Transactional
    public Map<String, Object> bankTransfer(AccountVoucherRequest request) {
        LocalDate date = parseDate(request.getDate(), LocalDate.now());
        assertOpen(date);
        BigDecimal amount = moneyRequired(request.getAmount());
        Long from = requireBank(request.getFromBankId());
        Long to = requireBank(request.getToBankId());
        if (from.equals(to)) {
            throw new RuntimeException("Choose two different banks");
        }
        assertEnough(BANK, from, amount, bankName(from) + " balance");
        String narr = "Transfer " + bankName(from) + " → " + bankName(to)
                + (nz(request.getNarration()).isBlank() ? "" : " - " + request.getNarration().trim());
        long vch = insertVoucher("BANK_TRANSFER", date, amount, narr, "Transfer", "BANK", from, to,
                "BANK_TRANSFER", null);
        insertEntry(vch, BANK, to, narr, amount, BigDecimal.ZERO);
        insertEntry(vch, BANK, from, narr, BigDecimal.ZERO, amount);
        return Map.of("id", vch, "voucherNo", voucherNoOf(vch));
    }

    public Map<String, Object> balances() {
        return Map.of(
                "cash", moneyVal(balance(CASH, null, null)),
                "banks", banks(true)
        );
    }

    public List<LedgerAccount> ledgerAccounts() {
        List<LedgerAccount> list = new ArrayList<>();
        list.add(account(CASH, "Cash in hand"));
        for (BankData bank : banks(false)) {
            list.add(account(BANK + ":" + bank.getId(), bank.getName()));
        }
        list.add(account(COLLECTION, "Collection"));
        list.add(account(SAVING, "Member savings"));
        list.add(account(EXPENSE, "Expense"));
        return list;
    }

    public BookReport cashBook(String fromValue, String toValue) {
        return book(CASH, null, "Cash in hand", fromValue, toValue);
    }

    public BookReport bankBook(Long bankId, String fromValue, String toValue) {
        BankData bank = banks(false).stream().filter(b -> bankId != null && bankId.equals(b.getId())).findFirst()
                .orElseThrow(() -> new RuntimeException("Select a bank"));
        return book(BANK, bankId, bank.getName(), fromValue, toValue);
    }

    public BookReport ledger(String code, String fromValue, String toValue) {
        String raw = nz(code);
        if (raw.startsWith("BANK:")) {
            long bankId = Long.parseLong(raw.substring(5));
            return bankBook(bankId, fromValue, toValue);
        }
        if (CASH.equals(raw)) {
            return cashBook(fromValue, toValue);
        }
        if (SAVING.equals(raw)) {
            return book(SAVING, null, "Member savings", fromValue, toValue);
        }
        String name = COLLECTION.equals(raw) ? "Collection" : EXPENSE.equals(raw) ? "Expense" : raw;
        return book(raw, null, name, fromValue, toValue);
    }

    public DayEndData dayEndPreview(String dateValue) {
        LocalDate date = parseDate(dateValue, LocalDate.now());
        DayEndData data = new DayEndData();
        data.setDate(date.toString());
        List<Map<String, Object>> closed = jdbcTemplate.queryForList(
                "SELECT opening_cash, cash_in, cash_out, closing_cash, closed_at FROM acc_day_end WHERE close_date = ?",
                Date.valueOf(date)
        );
        BigDecimal opening = previousClosingCash(date);
        BigDecimal cashIn = movement(CASH, null, date, true);
        BigDecimal cashOut = movement(CASH, null, date, false);
        data.setOpeningCash(moneyVal(opening));
        data.setCashIn(moneyVal(cashIn));
        data.setCashOut(moneyVal(cashOut));
        data.setClosingCash(moneyVal(opening.add(cashIn).subtract(cashOut)));
        data.setBanks(banks(true));
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM acc_vouchers WHERE voucher_date = ?",
                Integer.class,
                Date.valueOf(date)
        );
        data.setVoucherCount(count == null ? 0 : count);
        if (!closed.isEmpty()) {
            data.setClosed(true);
            Map<String, Object> row = closed.get(0);
            data.setOpeningCash(moneyVal(decimal(row.get("opening_cash"))));
            data.setCashIn(moneyVal(decimal(row.get("cash_in"))));
            data.setCashOut(moneyVal(decimal(row.get("cash_out"))));
            data.setClosingCash(moneyVal(decimal(row.get("closing_cash"))));
            Object at = row.get("closed_at");
            data.setClosedAt(at == null ? null : at.toString());
        } else {
            data.setClosed(false);
        }
        return data;
    }

    @Transactional
    public DayEndData closeDay(String dateValue) {
        LocalDate date = parseDate(dateValue, LocalDate.now());
        if (date.isAfter(LocalDate.now())) {
            throw new RuntimeException("Cannot close a future date");
        }
        assertOpen(date);
        DayEndData preview = dayEndPreview(date.toString());
        Long uid = currentUserId();
        jdbcTemplate.update(
                "INSERT INTO acc_day_end (close_date, opening_cash, cash_in, cash_out, closing_cash, uid) VALUES (?, ?, ?, ?, ?, ?)",
                Date.valueOf(date),
                decimal(preview.getOpeningCash()),
                decimal(preview.getCashIn()),
                decimal(preview.getCashOut()),
                decimal(preview.getClosingCash()),
                uid
        );
        return dayEndPreview(date.toString());
    }

    private BookReport book(String account, Long bankId, String name, String fromValue, String toValue) {
        LocalDate from = parseDate(fromValue, LocalDate.now().withDayOfMonth(1));
        LocalDate to = parseDate(toValue, LocalDate.now());
        if (from.isAfter(to)) {
            throw new RuntimeException("From date cannot be after to date");
        }
        BookReport report = new BookReport();
        report.setAccount(name);
        report.setFromDate(from.toString());
        report.setToDate(to.toString());
        BigDecimal opening = balance(account, bankId, from.minusDays(1));
        report.setOpening(moneyVal(opening));
        StringBuilder sql = new StringBuilder(
                "SELECT v.voucher_date, v.voucher_no, v.voucher_type, IFNULL(e.particular, IFNULL(v.narration,'')) AS particular, "
                        + "e.debit, e.credit FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id "
                        + "WHERE e.account_code = ? AND v.voucher_date >= ? AND v.voucher_date <= ?"
        );
        List<Object> args = new ArrayList<>();
        args.add(account);
        args.add(Date.valueOf(from));
        args.add(Date.valueOf(to));
        if (BANK.equals(account)) {
            sql.append(" AND e.bank_id = ?");
            args.add(bankId);
        }
        sql.append(" ORDER BY v.voucher_date ASC, v.id ASC, e.id ASC");
        BigDecimal cursor = opening;
        BigDecimal debit = BigDecimal.ZERO;
        BigDecimal credit = BigDecimal.ZERO;
        List<BookLine> lines = jdbcTemplate.query(sql.toString(), (rs, i) -> {
            BookLine line = new BookLine();
            Date on = rs.getDate("voucher_date");
            line.setDate(on == null ? null : on.toLocalDate().toString());
            line.setVoucherNo(rs.getString("voucher_no"));
            line.setType(labelType(rs.getString("voucher_type")));
            line.setParticular(rs.getString("particular"));
            line.setDebit(moneyVal(rs.getBigDecimal("debit")));
            line.setCredit(moneyVal(rs.getBigDecimal("credit")));
            return line;
        }, args.toArray());
        for (BookLine line : lines) {
            cursor = cursor.add(decimal(line.getDebit())).subtract(decimal(line.getCredit()));
            line.setBalance(moneyVal(cursor));
            debit = debit.add(decimal(line.getDebit()));
            credit = credit.add(decimal(line.getCredit()));
        }
        report.setLines(lines);
        report.setTotalDebit(moneyVal(debit));
        report.setTotalCredit(moneyVal(credit));
        report.setClosing(moneyVal(cursor));
        return report;
    }

    private BigDecimal balance(String account, Long bankId, LocalDate until) {
        StringBuilder sql = new StringBuilder(
                "SELECT IFNULL(SUM(e.debit - e.credit),0) FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id "
                        + "WHERE e.account_code = ?"
        );
        List<Object> args = new ArrayList<>();
        args.add(account);
        if (BANK.equals(account)) {
            sql.append(" AND e.bank_id = ?");
            args.add(bankId == null ? 0 : bankId);
        }
        if (until != null) {
            sql.append(" AND v.voucher_date <= ?");
            args.add(Date.valueOf(until));
        }
        BigDecimal val = jdbcTemplate.query(sql.toString(), rs -> rs.next() ? rs.getBigDecimal(1) : BigDecimal.ZERO, args.toArray());
        return decimal(val);
    }

    private BigDecimal movement(String account, Long bankId, LocalDate date, boolean inflow) {
        String col = inflow ? "e.debit" : "e.credit";
        StringBuilder sql = new StringBuilder(
                "SELECT IFNULL(SUM(" + col + "),0) FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id "
                        + "WHERE e.account_code = ? AND v.voucher_date = ?"
        );
        List<Object> args = new ArrayList<>();
        args.add(account);
        args.add(Date.valueOf(date));
        if (BANK.equals(account) && bankId != null) {
            sql.append(" AND e.bank_id = ?");
            args.add(bankId);
        }
        BigDecimal val = jdbcTemplate.query(sql.toString(), rs -> rs.next() ? rs.getBigDecimal(1) : BigDecimal.ZERO, args.toArray());
        return decimal(val);
    }

    private BigDecimal previousClosingCash(LocalDate date) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT closing_cash FROM acc_day_end WHERE close_date < ? ORDER BY close_date DESC LIMIT 1",
                Date.valueOf(date)
        );
        if (!rows.isEmpty()) {
            return decimal(rows.get(0).get("closing_cash"));
        }
        return balance(CASH, null, date.minusDays(1));
    }

    private void reverseVoucher(long voucherId, LocalDate date, String reason) {
        List<Map<String, Object>> lines = jdbcTemplate.queryForList(
                "SELECT account_code, bank_id, particular, debit, credit FROM acc_entries WHERE voucher_id = ?",
                voucherId
        );
        if (lines.isEmpty()) {
            return;
        }
        BigDecimal amount = decimal(jdbcTemplate.query(
                "SELECT amount FROM acc_vouchers WHERE id = ?",
                rs -> rs.next() ? rs.getBigDecimal(1) : BigDecimal.ZERO,
                voucherId
        ));
        long vch = insertVoucher("REVERSAL", date, amount, reason, "Reversal", null, null, null, "REVERSAL", voucherId);
        for (Map<String, Object> line : lines) {
            insertEntry(
                    vch,
                    nz((String) line.get("account_code")),
                    line.get("bank_id") instanceof Number n ? n.longValue() : null,
                    reason,
                    decimal(line.get("credit")),
                    decimal(line.get("debit"))
            );
        }
    }

    private long insertVoucher(String type, LocalDate date, BigDecimal amount, String narration, String head,
                               String payMode, Long bankId, Long bankTo, String refType, Long refId) {
        String no = nextVoucherNo();
        KeyHolder keys = new GeneratedKeyHolder();
        Long uid = currentUserId();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO acc_vouchers (voucher_no, voucher_date, voucher_type, amount, narration, head, pay_mode, "
                            + "bank_id, bank_id_to, ref_type, ref_id, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, no);
            ps.setDate(2, Date.valueOf(date));
            ps.setString(3, type);
            ps.setBigDecimal(4, amount);
            ps.setString(5, narration);
            ps.setString(6, head);
            ps.setString(7, payMode);
            if (bankId == null) {
                ps.setObject(8, null);
            } else {
                ps.setLong(8, bankId);
            }
            if (bankTo == null) {
                ps.setObject(9, null);
            } else {
                ps.setLong(9, bankTo);
            }
            ps.setString(10, refType);
            if (refId == null) {
                ps.setObject(11, null);
            } else {
                ps.setLong(11, refId);
            }
            if (uid == null) {
                ps.setObject(12, null);
            } else {
                ps.setLong(12, uid);
            }
            return ps;
        }, keys);
        return generatedId(keys);
    }

    private void insertEntry(long voucherId, String account, Long bankId, String particular, BigDecimal debit, BigDecimal credit) {
        jdbcTemplate.update(
                "INSERT INTO acc_entries (voucher_id, account_code, bank_id, particular, debit, credit) VALUES (?, ?, ?, ?, ?, ?)",
                voucherId, account, bankId, particular, decimal(debit), decimal(credit)
        );
    }

    private String nextVoucherNo() {
        Integer max = jdbcTemplate.queryForObject(
                "SELECT MAX(CAST(SUBSTRING(voucher_no, 4) AS UNSIGNED)) FROM acc_vouchers WHERE voucher_no REGEXP '^ACC[0-9]+$'",
                Integer.class
        );
        int n = (max == null ? 0 : max) + 1;
        return "ACC" + String.format("%04d", n);
    }

    private String voucherNoOf(long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT voucher_no FROM acc_vouchers WHERE id = ?", id);
        return rows.isEmpty() ? "" : String.valueOf(rows.get(0).get("voucher_no"));
    }

    private String bankName(Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT name FROM acc_banks WHERE id = ?", id);
        if (rows.isEmpty()) {
            throw new RuntimeException("Bank not found");
        }
        return String.valueOf(rows.get(0).get("name"));
    }

    private void assertEnough(String account, Long bankId, BigDecimal amount, String label) {
        BigDecimal available = balance(account, bankId, null);
        if (amount.compareTo(available) > 0) {
            throw new RuntimeException(label + " is only ₹" + available.toPlainString());
        }
    }

    private Long requireBank(Long id) {
        if (id == null || id <= 0) {
            throw new RuntimeException("Select a bank");
        }
        bankName(id);
        return id;
    }

    private Long requireBankIfNeeded(String mode, Long bankId) {
        if ("BANK".equals(mode)) {
            return requireBank(bankId);
        }
        return null;
    }

    private String normalizeMode(String mode) {
        String m = nz(mode).toUpperCase();
        if (m.isBlank() || "CASH".equals(m)) {
            return "CASH";
        }
        if ("BANK".equals(m)) {
            return "BANK";
        }
        throw new RuntimeException("Choose Cash or Bank");
    }

    private LedgerAccount account(String code, String name) {
        LedgerAccount row = new LedgerAccount();
        row.setCode(code);
        row.setName(name);
        return row;
    }

    private String labelType(String type) {
        if (type == null) {
            return "";
        }
        return switch (type) {
            case "COLLECTION" -> "Collection";
            case "EXPENSE" -> "Expense";
            case "CASH_DEPOSIT" -> "Cash deposit";
            case "BANK_TRANSFER" -> "Transfer";
            case "OPENING" -> "Opening";
            case "REVERSAL" -> "Reversal";
            default -> type;
        };
    }

    private long generatedId(KeyHolder keys) {
        Number key = keys.getKey();
        if (key != null) {
            return key.longValue();
        }
        Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
        return last == null ? 0 : last;
    }

    private LocalDate parseDate(String value, LocalDate fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (Exception ex) {
            throw new RuntimeException("Invalid date");
        }
    }

    private LocalDate toDate(Object value) {
        if (value instanceof Date d) {
            return d.toLocalDate();
        }
        if (value instanceof java.util.Date d) {
            return new Date(d.getTime()).toLocalDate();
        }
        return LocalDate.parse(String.valueOf(value).substring(0, 10));
    }

    private BigDecimal moneyRequired(Double value) {
        BigDecimal n = money(value);
        if (n.compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Enter a valid amount");
        }
        return n;
    }

    private BigDecimal money(Double value) {
        if (value == null || !Double.isFinite(value)) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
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

    private String required(String value, String message) {
        if (value == null || value.trim().isEmpty()) {
            throw new RuntimeException(message);
        }
        return value.trim();
    }

    private String nz(String value) {
        return value == null ? "" : value.trim();
    }

    private Long currentUserId() {
        AppUser user = AppContext.get();
        return user == null ? null : user.getId();
    }
}
