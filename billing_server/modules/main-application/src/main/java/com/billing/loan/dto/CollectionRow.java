package com.billing.loan.dto;

import lombok.Data;

@Data
public class CollectionRow {
    private Long id;
    private Long loanId;
    private String loanNo;
    private Long borrowerId;
    private String borrowerName;
    private String phone;
    private String scheduleLabel;
    private Double amount;
    private String collectedOn;
    private String notes;
    private String payMode;
    private Long bankId;
    private String bankName;
    private Integer installmentNo;
    private String statusLabel;
    private String detail;
}
