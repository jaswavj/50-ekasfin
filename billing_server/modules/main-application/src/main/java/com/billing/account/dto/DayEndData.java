package com.billing.account.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class DayEndData {
    private String date;
    private Boolean closed;
    private Double openingCash;
    private Double cashIn;
    private Double cashOut;
    private Double closingCash;
    private List<BankData> banks = new ArrayList<>();
    private Integer voucherCount;
    private String closedAt;
    private String closedBy;
}
