package com.billing.loan.dto;

import lombok.Data;

@Data
public class CollectResult {
    private Long id;
    private Long loanId;
    private Double amount;
    private Double savingAmount;
    private Double remaining;
    private Integer paidCount;
    private Boolean closed;
}
