package com.billing.loan.dto;

import lombok.Data;

@Data
public class BorrowerData {
    private Long id;
    private String loanNo;
    private String name;
    private String phone;
    private String address;
    private String idType;
    private String idNo;
}
