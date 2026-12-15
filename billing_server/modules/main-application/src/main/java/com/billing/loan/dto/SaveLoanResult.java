package com.billing.loan.dto;

import lombok.Data;

@Data
public class SaveLoanResult {
    private Long id;
    private String loanNo;
    private Long borrowerId;
    private Double totalAmount;
    private Double installmentAmount;
}
