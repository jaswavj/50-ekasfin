package com.billing.loan.dto;

import lombok.Data;

@Data
public class DashboardDueRow {
    private Long id;
    private Long borrowerId;
    private String loanNo;
    private String borrowerName;
    private String phone;
    private String scheduleLabel;
    private Double dueAmount;
    private Double remaining;
}
