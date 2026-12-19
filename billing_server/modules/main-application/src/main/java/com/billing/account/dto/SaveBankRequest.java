package com.billing.account.dto;

import lombok.Data;

@Data
public class SaveBankRequest {
    private Long id;
    private String name;
    private String accountNo;
    private String ifsc;
    private String branchName;
    private Double openingBalance;
    private String openingDate;
    private Boolean active;
}
