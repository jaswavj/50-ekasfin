package com.billing.loan.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class SavingLedgerData {
    private Long borrowerId;
    private String name;
    private String phone;
    private Double total;
    private Integer entries;
    private List<SavingEntryData> items = new ArrayList<>();
}
