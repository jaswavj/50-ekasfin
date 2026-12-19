package com.billing.loan.dto;

import lombok.Data;

@Data
public class CollectRequest {
    private Double amount;
    private String collectedOn;
    private String notes;
    private String payMode;
    private Long bankId;
}
