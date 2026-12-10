package com.billing.admin;

import com.billing.admin.dto.CompanyDetailsData;
import com.billing.branch.BranchLoginService;
import com.billing.data.AppUser;
import com.billing.filters.AppContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PostConstruct;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final JdbcTemplate jdbcTemplate;
    private final BranchLoginService branchLoginService;

    @PostConstruct
    public void init() {
        try {
            ensureBillingTypeColumn();
            addIntColumn("barcode_per_row", 1);
            addIntColumn("barcode_width_mm", 50);
            addIntColumn("barcode_height_mm", 30);
            addIntColumn("thermal_print_type", 1);
            addIntColumn("thermal_txt_file", 0);
            addIntColumn("is_editable_price", 1);
            addIntColumn("is_tax", 1);
            addIntColumn("is_enable_commission", 1);
            addIntColumn("is_loyalty", 0);
            addTableColumn("company_details", "loyalty_percent", "DOUBLE(10,3) NOT NULL DEFAULT 0");
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(AdminService.class)
                    .warn("Could not apply admin schema checks: {}", ex.getMessage());
        }
    }

    public CompanyDetailsData company() {
        Long branchId = currentBranchId();
        List<CompanyDetailsData> rows = branchId == null
                ? jdbcTemplate.query(companySelectSql() + " ORDER BY id LIMIT 1", (rs, i) -> mapCompany(rs))
                : jdbcTemplate.query(companySelectSql() + " WHERE id = ?", (rs, i) -> mapCompany(rs), branchId);
        if (rows.isEmpty()) {
            CompanyDetailsData empty = new CompanyDetailsData();
            empty.setPrintType(1);
            empty.setThermalPrintType(1);
            empty.setThermalTxtFile(0);
            empty.setBillingType(1);
            empty.setShopName("");
            empty.setAddress("");
            empty.setGstin("");
            empty.setPrinterName("");
            empty.setBankDetails("");
            empty.setBarcodePrinter("");
            empty.setBarcodePerRow(1);
            empty.setBarcodeWidthMm(50);
            empty.setBarcodeHeightMm(30);
            empty.setIsEditablePrice(1);
            empty.setIsTax(1);
            empty.setIsEnableCommission(1);
            empty.setIsLoyalty(0);
            empty.setLoyaltyPercent(0d);
            empty.setBranchCode("MAIN");
            return empty;
        }
        return rows.get(0);
    }

    @Transactional
    public void saveCompany(CompanyDetailsData request) {
        String shopName = required(request.getShopName(), "Please fill all required fields");
        String address = required(request.getAddress(), "Please fill all required fields");
        int printType = request.getPrintType() == null ? 1 : request.getPrintType();
        if (printType != 1 && printType != 2) {
            throw new RuntimeException("Invalid print type");
        }
        int thermalPrintType = normalizeThermalPrintType(request.getThermalPrintType());
        int thermalTxtFile = normalizeFlag(request.getThermalTxtFile());
        String printerName = nz(request.getPrinterName()).trim();
        if (printType == 1 && printerName.isEmpty()) {
            throw new RuntimeException("Printer name is required for thermal printing");
        }
        String gstin = nz(request.getGstin()).trim().toUpperCase();
        if (!gstin.isEmpty() && gstin.length() != 15) {
            throw new RuntimeException("GSTIN must be 15 characters");
        }
        String bankDetails = nz(request.getBankDetails()).trim();
        String barcodePrinter = nz(request.getBarcodePrinter()).trim();
        int billingType = normalizeBillingType(request.getBillingType());
        int barcodePerRow = clamp(request.getBarcodePerRow(), 1, 12, 1);
        int barcodeWidthMm = clamp(request.getBarcodeWidthMm(), 20, 210, 50);
        int barcodeHeightMm = clamp(request.getBarcodeHeightMm(), 15, 150, 30);
        int isEditablePrice = normalizeFlag(request.getIsEditablePrice());
        int isTax = flagOrDefault(request.getIsTax(), 1);
        int isEnableCommission = flagOrDefault(request.getIsEnableCommission(), 1);
        int isLoyalty = flagOrDefault(request.getIsLoyalty(), 0);
        double loyaltyPercent = clampDouble(request.getLoyaltyPercent(), 0, 100, 0);
        String branchCode = normalizeBranchCode(request.getBranchCode());
        Long id = currentBranchId();
        if (id == null) {
            id = jdbcTemplate.query("SELECT id FROM company_details ORDER BY id LIMIT 1", rs -> rs.next() ? rs.getLong(1) : null);
        }
        ensureUniqueBranchCode(branchCode, id);
        if (id != null) {
            jdbcTemplate.update(
                    "UPDATE company_details SET shop_name=?, address=?, gstin=?, print_type=?, thermal_print_type=?, thermal_txt_file=?, billing_type=?, printer_name=?, bank_details=?, barcode_printer=?, barcode_per_row=?, barcode_width_mm=?, barcode_height_mm=?, is_editable_price=?, is_tax=?, is_enable_commission=?, is_loyalty=?, loyalty_percent=?, branch_code=? WHERE id=?",
                    shopName, address, gstin, printType, thermalPrintType, thermalTxtFile, billingType, printerName, bankDetails, barcodePrinter, barcodePerRow, barcodeWidthMm, barcodeHeightMm, isEditablePrice, isTax, isEnableCommission, isLoyalty, loyaltyPercent, branchCode, id
            );
        } else {
            jdbcTemplate.update(
                    "INSERT INTO company_details (shop_name, address, gstin, print_type, thermal_print_type, thermal_txt_file, billing_type, printer_name, bank_details, barcode_printer, barcode_per_row, barcode_width_mm, barcode_height_mm, is_editable_price, is_tax, is_enable_commission, is_loyalty, loyalty_percent, branch_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    shopName, address, gstin, printType, thermalPrintType, thermalTxtFile, billingType, printerName, bankDetails, barcodePrinter, barcodePerRow, barcodeWidthMm, barcodeHeightMm, isEditablePrice, isTax, isEnableCommission, isLoyalty, loyaltyPercent, branchCode
            );
        }
    }

    @Transactional
    public void addBranch(CompanyDetailsData request) {
        if (!isAdmin()) {
            throw new RuntimeException("Only an admin can add a branch");
        }
        branchLoginService.requireId();
        String shopName = required(request.getShopName(), "Please fill all required fields");
        String address = required(request.getAddress(), "Please fill all required fields");
        String branchCode = normalizeBranchCode(request.getBranchCode());
        ensureUniqueBranchCode(branchCode, null);
        String gstin = nz(request.getGstin()).trim().toUpperCase();
        if (!gstin.isEmpty() && gstin.length() != 15) {
            throw new RuntimeException("GSTIN must be 15 characters");
        }
        CompanyDetailsData current = company();
        int printType = request.getPrintType() == null ? current.getPrintType() : request.getPrintType();
        int thermalPrintType = normalizeThermalPrintType(request.getThermalPrintType() == null ? current.getThermalPrintType() : request.getThermalPrintType());
        int thermalTxtFile = normalizeFlag(request.getThermalTxtFile() == null ? current.getThermalTxtFile() : request.getThermalTxtFile());
        String printerName = nz(request.getPrinterName()).isBlank() ? nz(current.getPrinterName()) : nz(request.getPrinterName()).trim();
        String bankDetails = nz(request.getBankDetails()).isBlank() ? nz(current.getBankDetails()) : nz(request.getBankDetails()).trim();
        String barcodePrinter = nz(request.getBarcodePrinter()).isBlank() ? nz(current.getBarcodePrinter()) : nz(request.getBarcodePrinter()).trim();
        int billingType = normalizeBillingType(request.getBillingType() == null ? current.getBillingType() : request.getBillingType());
        int barcodePerRow = clamp(request.getBarcodePerRow() == null ? current.getBarcodePerRow() : request.getBarcodePerRow(), 1, 12, 1);
        int barcodeWidthMm = clamp(request.getBarcodeWidthMm() == null ? current.getBarcodeWidthMm() : request.getBarcodeWidthMm(), 20, 210, 50);
        int barcodeHeightMm = clamp(request.getBarcodeHeightMm() == null ? current.getBarcodeHeightMm() : request.getBarcodeHeightMm(), 15, 150, 30);
        int isEditablePrice = normalizeFlag(request.getIsEditablePrice() == null ? current.getIsEditablePrice() : request.getIsEditablePrice());
        int isTax = flagOrDefault(request.getIsTax() == null ? current.getIsTax() : request.getIsTax(), 1);
        int isEnableCommission = flagOrDefault(request.getIsEnableCommission() == null ? current.getIsEnableCommission() : request.getIsEnableCommission(), 1);
        int isLoyalty = flagOrDefault(request.getIsLoyalty() == null ? current.getIsLoyalty() : request.getIsLoyalty(), 0);
        double loyaltyPercent = clampDouble(request.getLoyaltyPercent() == null ? current.getLoyaltyPercent() : request.getLoyaltyPercent(), 0, 100, 0);
        KeyHolder keys = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO company_details (shop_name, address, gstin, print_type, thermal_print_type, thermal_txt_file, billing_type, printer_name, bank_details, barcode_printer, barcode_per_row, barcode_width_mm, barcode_height_mm, is_editable_price, is_tax, is_enable_commission, is_loyalty, loyalty_percent, branch_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, shopName);
            ps.setString(2, address);
            ps.setString(3, gstin);
            ps.setInt(4, printType);
            ps.setInt(5, thermalPrintType);
            ps.setInt(6, thermalTxtFile);
            ps.setInt(7, billingType);
            ps.setString(8, printerName);
            ps.setString(9, bankDetails);
            ps.setString(10, barcodePrinter);
            ps.setInt(11, barcodePerRow);
            ps.setInt(12, barcodeWidthMm);
            ps.setInt(13, barcodeHeightMm);
            ps.setInt(14, isEditablePrice);
            ps.setInt(15, isTax);
            ps.setInt(16, isEnableCommission);
            ps.setInt(17, isLoyalty);
            ps.setDouble(18, loyaltyPercent);
            ps.setString(19, branchCode);
            return ps;
        }, keys);
        Number key = keys.getKey();
        if (key == null) {
            throw new RuntimeException("Failed to create branch");
        }
        cloneCurrentUser(key.longValue());
    }

    private void ensureBillingTypeColumn() {
        try {
            Integer found = jdbcTemplate.query(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS " +
                            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'company_details' AND COLUMN_NAME = 'billing_type'",
                    rs -> rs.next() ? rs.getInt(1) : 0
            );
            if (found == null || found == 0) {
                jdbcTemplate.execute("ALTER TABLE company_details ADD COLUMN billing_type INT NOT NULL DEFAULT 1");
            }
        } catch (Exception ignored) {
            // existing databases keep Type (1) until the column can be added
        }
    }

    private int normalizeBillingType(Integer billingType) {
        return billingType != null && billingType == 2 ? 2 : 1;
    }

    private int normalizeThermalPrintType(Integer thermalPrintType) {
        return thermalPrintType != null && thermalPrintType == 2 ? 2 : 1;
    }

    private int normalizeFlag(Integer value) {
        return value != null && value == 1 ? 1 : 0;
    }

    private int flagOrDefault(Integer value, int whenNull) {
        if (value == null) {
            return whenNull;
        }
        return value == 1 ? 1 : 0;
    }

    private void addIntColumn(String name, int def) {
        addTableColumn("company_details", name, "int NOT NULL DEFAULT " + def);
    }

    private void addTableColumn(String table, String name, String definition) {
        try {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    Integer.class,
                    table,
                    name
            );
            if (count == null || count == 0) {
                jdbcTemplate.execute("ALTER TABLE " + table + " ADD COLUMN " + name + " " + definition);
            }
        } catch (Exception ignored) {
            // existing databases keep defaults until the column can be added
        }
    }

    private double clampDouble(Double value, double min, double max, double fallback) {
        double n = value == null || Double.isNaN(value) ? fallback : value;
        if (n < min) return min;
        if (n > max) return max;
        return n;
    }

    private int clamp(Integer value, int min, int max, int fallback) {
        int n = value == null ? fallback : value;
        if (n < min) return min;
        if (n > max) return max;
        return n;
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

    private String companySelectSql() {
        return "SELECT id, IFNULL(branch_code,'') AS branch_code, shop_name, address, gstin, print_type, IFNULL(thermal_print_type, 1) AS thermal_print_type, " +
                "IFNULL(thermal_txt_file, 0) AS thermal_txt_file, " +
                "IFNULL(billing_type, 1) AS billing_type, printer_name, bank_details, barcode_printer, " +
                "IFNULL(barcode_per_row, 1) AS barcode_per_row, IFNULL(barcode_width_mm, 50) AS barcode_width_mm, " +
                "IFNULL(barcode_height_mm, 30) AS barcode_height_mm, " +
                "IFNULL(is_editable_price, 1) AS is_editable_price, " +
                "IFNULL(is_tax, 1) AS is_tax, IFNULL(is_enable_commission, 1) AS is_enable_commission, " +
                "IFNULL(is_loyalty, 0) AS is_loyalty, IFNULL(loyalty_percent, 0) AS loyalty_percent FROM company_details";
    }

    private CompanyDetailsData mapCompany(ResultSet rs) throws SQLException {
        CompanyDetailsData data = new CompanyDetailsData();
        data.setId(rs.getLong("id"));
        data.setBranchCode(nz(rs.getString("branch_code")));
        data.setShopName(nz(rs.getString("shop_name")));
        data.setAddress(nz(rs.getString("address")));
        data.setGstin(nz(rs.getString("gstin")));
        data.setPrintType(rs.getInt("print_type"));
        data.setThermalPrintType(normalizeThermalPrintType(rs.getInt("thermal_print_type")));
        data.setThermalTxtFile(normalizeFlag(rs.getInt("thermal_txt_file")));
        data.setBillingType(normalizeBillingType(rs.getInt("billing_type")));
        data.setPrinterName(nz(rs.getString("printer_name")));
        data.setBankDetails(nz(rs.getString("bank_details")));
        data.setBarcodePrinter(nz(rs.getString("barcode_printer")));
        data.setBarcodePerRow(clamp(rs.getInt("barcode_per_row"), 1, 12, 1));
        data.setBarcodeWidthMm(clamp(rs.getInt("barcode_width_mm"), 20, 210, 50));
        data.setBarcodeHeightMm(clamp(rs.getInt("barcode_height_mm"), 15, 150, 30));
        data.setIsEditablePrice(normalizeFlag(rs.getInt("is_editable_price")));
        data.setIsTax(flagOrDefault(rs.getInt("is_tax"), 1));
        data.setIsEnableCommission(flagOrDefault(rs.getInt("is_enable_commission"), 1));
        data.setIsLoyalty(flagOrDefault(rs.getInt("is_loyalty"), 0));
        data.setLoyaltyPercent(rs.getDouble("loyalty_percent"));
        return data;
    }

    private boolean isAdmin() {
        AppUser user = AppContext.get();
        return user != null && user.getUser() != null
                && user.getUser().getIsAdmin() != null
                && user.getUser().getIsAdmin() == 1;
    }

    private Long currentBranchId() {
        AppUser user = AppContext.get();
        return user == null ? null : user.getBranchId();
    }

    private String normalizeBranchCode(String value) {
        String code = nz(value).trim();
        if (code.isEmpty()) {
            throw new RuntimeException("Branch code is required");
        }
        if (code.length() > 64) {
            throw new RuntimeException("Branch code is too long");
        }
        return code;
    }

    private void ensureUniqueBranchCode(String branchCode, Long excludeId) {
        Integer n = excludeId == null
                ? jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM company_details WHERE LOWER(TRIM(IFNULL(branch_code,''))) = LOWER(?)",
                Integer.class,
                branchCode
        )
                : jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM company_details WHERE LOWER(TRIM(IFNULL(branch_code,''))) = LOWER(?) AND id <> ?",
                Integer.class,
                branchCode,
                excludeId
        );
        if (n != null && n > 0) {
            throw new RuntimeException("Branch code already exists");
        }
    }

    private void cloneCurrentUser(long newBranchId) {
        AppUser appUser = AppContext.get();
        if (appUser == null || appUser.getId() == null) {
            throw new RuntimeException("Login required to add a branch");
        }
        long sourceUserId = appUser.getId();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO users (user_name, password, is_active, fullName, disc_per, branch_id, is_admin) " +
                            "SELECT user_name, password, is_active, fullName, IFNULL(disc_per, 100), ?, IFNULL(is_admin, 0) FROM users WHERE id = ?",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setLong(1, newBranchId);
            ps.setLong(2, sourceUserId);
            return ps;
        }, keys);
        long newUserId = generatedId(keys);
        if (newUserId <= 0) {
            Long last = jdbcTemplate.query("SELECT LAST_INSERT_ID()", rs -> rs.next() ? rs.getLong(1) : 0L);
            newUserId = last == null ? 0 : last;
        }
        if (newUserId <= 0) {
            throw new RuntimeException("Failed to clone branch user");
        }
        jdbcTemplate.update(
                "INSERT INTO user_permission (module_id, uid, date, time) " +
                        "SELECT module_id, ?, CURDATE(), CURTIME() FROM user_permission WHERE uid = ?",
                newUserId,
                sourceUserId
        );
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
