package com.billing.account;

import com.billing.account.dto.AccountVoucherRequest;
import com.billing.account.dto.SaveBankRequest;
import com.billing.core.response.ResponseDO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/accounts")
public class AccountController {

    private final AccountService accountService;

    @GetMapping("/banks")
    public ResponseDO banks(@RequestParam(defaultValue = "false") boolean active) {
        return ok(accountService.banks(active));
    }

    @PostMapping("/banks")
    public ResponseDO saveBank(@RequestBody SaveBankRequest request) {
        return ok(accountService.saveBank(request));
    }

    @PostMapping("/expense")
    public ResponseDO expense(@RequestBody AccountVoucherRequest request) {
        return ok(accountService.expense(request));
    }

    @PostMapping("/cash-deposit")
    public ResponseDO cashDeposit(@RequestBody AccountVoucherRequest request) {
        return ok(accountService.cashDeposit(request));
    }

    @PostMapping("/transfer")
    public ResponseDO transfer(@RequestBody AccountVoucherRequest request) {
        return ok(accountService.bankTransfer(request));
    }

    @GetMapping("/balances")
    public ResponseDO balances() {
        return ok(accountService.balances());
    }

    @GetMapping("/ledger-accounts")
    public ResponseDO ledgerAccounts() {
        return ok(accountService.ledgerAccounts());
    }

    @GetMapping("/cash-book")
    public ResponseDO cashBook(
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(accountService.cashBook(from, to));
    }

    @GetMapping("/bank-book")
    public ResponseDO bankBook(
            @RequestParam Long bankId,
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(accountService.bankBook(bankId, from, to));
    }

    @GetMapping("/ledger")
    public ResponseDO ledger(
            @RequestParam String account,
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(accountService.ledger(account, from, to));
    }

    @GetMapping("/day-end")
    public ResponseDO dayEnd(@RequestParam(defaultValue = "") String date) {
        return ok(accountService.dayEndPreview(date));
    }

    @PostMapping("/day-end")
    public ResponseDO closeDay(@RequestBody AccountVoucherRequest request) {
        return ok(accountService.closeDay(request.getDate()));
    }

    private ResponseDO ok(Object data) {
        ResponseDO response = new ResponseDO();
        response.setSuccess(true);
        response.setData(data);
        return response;
    }
}
