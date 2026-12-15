package com.billing.loan.dto;

import lombok.Data;

@Data
public class DashboardTypeSlice {
    private String type;
    private Integer loans;
    private Double amount;
}
