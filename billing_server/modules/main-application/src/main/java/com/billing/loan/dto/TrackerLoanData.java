package com.billing.loan.dto;

import lombok.Data;

@Data
public class TrackerLoanData {
    private Long id;
    private String loanNo;
    private Long borrowerId;
    private String borrowerName;
    private String phone;
    private String address;
    private String collectionType;
    private Integer collectionDay;
    private String scheduleLabel;
    private Double loanAmount;
    private Double installmentAmount;
    private Integer installmentCount;
    private Integer paidCount;
    private Double paidAmount;
    private Double totalAmount;
    private Double remaining;
    private Double currentPaid;
    private Double currentDue;
    private Double currentBalance;
    private String issueDate;
    private String nextDueDate;
    private Integer overdueDays;
    private Boolean todayDue;
    private Boolean closed;
    private String status;
}
