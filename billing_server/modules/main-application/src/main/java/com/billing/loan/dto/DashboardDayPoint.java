package com.billing.loan.dto;

import lombok.Data;

@Data
public class DashboardDayPoint {
    private String date;
    private Integer count;
    private Double amount;
}
