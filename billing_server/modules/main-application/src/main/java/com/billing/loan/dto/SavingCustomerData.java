package com.billing.loan.dto;

import lombok.Data;

@Data
public class SavingCustomerData {
    private Long borrowerId;
    private String name;
    private String phone;
    private Double total;
    private Integer entries;
}
