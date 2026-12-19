package com.billing.account.dto;

import lombok.Data;

@Data
public class AccountVoucherRequest {
    private String date;
    private Double amount;
    private String payMode;
    private Long bankId;
    private Long fromBankId;
    private Long toBankId;
    private String head;
    private String narration;
}
