package com.billing.users;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.stream.Collectors;

/**
 * Main menus are is_group=1. Sub menus are is_group=0 with group_id = parent id.
 * Finance app: loans 1-5, Accounts 6 with bank/expense/books/day-end, plus Admin (7).
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@RequiredArgsConstructor
public class UserModuleCatalog {

    private final JdbcTemplate jdbcTemplate;

    private static final Object[][] MODULES = {
            {1, "New Loan Application", 1, 0},
            {2, "Collection Sheet", 1, 0},
            {3, "Member profile view", 1, 0},
            {4, "Loan Report", 1, 0},
            {5, "Payment History", 1, 0},
            {8, "Savings", 1, 0},
            {6, "Accounts", 1, 0},
            {61, "Bank Master", 0, 6},
            {62, "Expense Entry", 0, 6},
            {63, "Cash Deposit", 0, 6},
            {64, "Bank Transfer", 0, 6},
            {65, "Cash Book", 0, 6},
            {66, "Bank Book", 0, 6},
            {67, "Ledger", 0, 6},
            {68, "Day End", 0, 6},
            {7, "Admin", 1, 0},
            {142, "Create User", 0, 7},
            {143, "User Permission", 0, 7},
            {147, "Company Details", 0, 7},
    };

    private static final int[] KEEP_IDS = {1, 2, 3, 4, 5, 8, 6, 61, 62, 63, 64, 65, 66, 67, 68, 7, 142, 143, 147};

    private static final String[] DROP_TABLES = {
            "attender", "bill_type", "configure_bank_details", "configure_payment_type", "credit_days",
            "customer_account", "customers", "customers_exchange_point", "customers_loyalty_point",
            "daybook_opening_balance", "expense_entry", "expense_type", "gstin", "order_tables",
            "pro_bill_exchange", "prod_batch", "prod_batch_updated", "prod_batch_zero_stock_bill",
            "prod_bill", "prod_bill_cancel", "prod_bill_datechange", "prod_bill_details", "prod_bill_due",
            "prod_bill_due_collection", "prod_bill_edit_log", "prod_bill_payment", "prod_bill_payment_mode",
            "prod_bill_payment_type", "prod_bill_payment_type_change", "prod_brands", "prod_category",
            "prod_cheque_allocation", "prod_cheque_events", "prod_cheque_stock", "prod_ledger",
            "prod_lifecycle", "prod_order", "prod_order_details", "prod_product", "prod_product_components",
            "prod_purchase", "prod_purchase_counter", "prod_purchase_details", "prod_purchase_edit_log",
            "prod_purchase_entry_details_link", "prod_purchase_entry_link", "prod_purchase_order_counter",
            "prod_purchase_request", "prod_purchase_request_counter", "prod_purchase_request_details",
            "prod_purchase_return", "prod_purchase_return_details", "prod_purchase_supplier_payment",
            "prod_purchase_supplier_payment_details", "prod_quotation", "prod_quotation_details",
            "prod_stock_adjustment", "prod_stock_totals", "prod_supplier",
            "prod_supplier_cheque_allocation", "prod_supplier_cheque_events", "prod_supplier_cheque_stock",
            "prod_supplier_due", "prod_units", "sales_area", "sales_man", "special_permission",
            "supplier_account", "user_special_permission"
    };

    @PostConstruct
    public void ensureCatalog() {
        ensureColumn("is_group", "int NOT NULL DEFAULT 1");
        ensureColumn("group_id", "int NOT NULL DEFAULT 0");
        ensureColumn("is_active", "int NOT NULL DEFAULT 1");
        for (Object[] row : MODULES) {
            upsert((int) row[0], (String) row[1], (int) row[2], (int) row[3]);
        }
        retireUnusedModules();
        grantFinanceMenus();
        dropUnusedTables();
        try {
            jdbcTemplate.execute("ALTER TABLE user_modules AUTO_INCREMENT = 200");
        } catch (Exception ignored) {
            // shop DBs without ALTER privilege still have the seeded rows
        }
    }

    private void retireUnusedModules() {
        String keep = Arrays.stream(KEEP_IDS).mapToObj(String::valueOf).collect(Collectors.joining(","));
        try {
            jdbcTemplate.update("UPDATE user_modules SET is_active = 0 WHERE id NOT IN (" + keep + ")");
            jdbcTemplate.update("DELETE FROM user_permission WHERE module_id NOT IN (" + keep + ")");
            jdbcTemplate.update("DELETE FROM user_modules WHERE id NOT IN (" + keep + ")");
        } catch (Exception ignored) {
            // older shops without these rows still start
        }
    }

    private void grantFinanceMenus() {
        grantModule(1);
        grantModule(2);
        grantModule(3);
        grantModule(4);
        grantModule(5);
        grantModule(8);
        grantModule(6);
        grantModule(61);
        grantModule(62);
        grantModule(63);
        grantModule(64);
        grantModule(65);
        grantModule(66);
        grantModule(67);
        grantModule(68);
    }

    private void grantModule(int moduleId) {
        try {
            jdbcTemplate.update(
                    "INSERT INTO user_permission (uid, module_id, date, time) "
                            + "SELECT u.id, ?, CURDATE(), CURTIME() FROM users u "
                            + "WHERE IFNULL(u.is_active, 1) = 1 AND NOT EXISTS ("
                            + "SELECT 1 FROM user_permission x WHERE x.uid = u.id AND x.module_id = ?)",
                    moduleId,
                    moduleId
            );
        } catch (Exception ignored) {
            // shops without user_permission still start
        }
    }

    private void dropUnusedTables() {
        try {
            jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 0");
            for (String table : DROP_TABLES) {
                try {
                    jdbcTemplate.execute("DROP TABLE IF EXISTS `" + table + "`");
                } catch (Exception ex) {
                    log.warn("Could not drop table {}: {}", table, ex.getMessage());
                }
            }
        } catch (Exception ex) {
            log.warn("Could not drop unused billing tables: {}", ex.getMessage());
        } finally {
            try {
                jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 1");
            } catch (Exception ignored) {
                // restore best-effort
            }
        }
    }

    private void upsert(int id, String name, int isGroup, int groupId) {
        Integer exists = jdbcTemplate.query(
                "SELECT id FROM user_modules WHERE id = ?",
                rs -> rs.next() ? rs.getInt(1) : 0,
                id
        );
        if (exists != null && exists > 0) {
            jdbcTemplate.update(
                    "UPDATE user_modules SET module_name = ?, is_group = ?, group_id = ?, is_active = 1 WHERE id = ?",
                    name, isGroup, groupId, id
            );
            return;
        }
        if (hasColumn("is_active")) {
            jdbcTemplate.update(
                    "INSERT INTO user_modules (id, module_name, is_group, group_id, is_active) VALUES (?, ?, ?, ?, 1)",
                    id, name, isGroup, groupId
            );
            return;
        }
        jdbcTemplate.update(
                "INSERT INTO user_modules (id, module_name, is_group, group_id) VALUES (?, ?, ?, ?)",
                id, name, isGroup, groupId
        );
    }

    private void ensureColumn(String name, String definition) {
        if (hasColumn(name)) {
            return;
        }
        try {
            jdbcTemplate.execute("ALTER TABLE user_modules ADD COLUMN " + name + " " + definition);
        } catch (Exception ignored) {
            // older shop DBs keep working until the column is added
        }
    }

    private boolean hasColumn(String name) {
        try {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS "
                            + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_modules' AND COLUMN_NAME = ?",
                    Integer.class,
                    name
            );
            return count != null && count > 0;
        } catch (Exception ignored) {
            return false;
        }
    }
}
