package com.billing.loan.dto;

import lombok.Data;

@Data
public class SavingEntryData {
    private Long id;
    private Long loanId;
    private String loanNo;
    private Long collectionId;
    private Double amount;
    private String collectedOn;
    private String kind;
    private String notes;
}
