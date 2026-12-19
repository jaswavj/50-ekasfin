package com.billing.account.dto;

import lombok.Data;

@Data
public class BookLine {
    private String date;
    private String voucherNo;
    private String type;
    private String particular;
    private Double debit;
    private Double credit;
    private Double balance;
}
