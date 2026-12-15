package com.billing.loan;

import com.billing.core.response.ResponseDO;
import com.billing.loan.dto.CollectRequest;
import com.billing.loan.dto.SaveLoanRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/loans")
public class LoanController {

    private final LoanService loanService;

    @GetMapping("/borrowers")
    public ResponseDO borrowers(@RequestParam(defaultValue = "") String term) {
        return ok(loanService.searchBorrowers(term));
    }

    @PostMapping
    public ResponseDO create(@RequestBody SaveLoanRequest request) {
        return ok(loanService.create(request));
    }

    @GetMapping("/tracker")
    public ResponseDO tracker(
            @RequestParam(defaultValue = "") String type,
            @RequestParam(defaultValue = "") String term
    ) {
        return ok(loanService.tracker(type, term));
    }

    @GetMapping("/report")
    public ResponseDO report(
            @RequestParam(required = false) Long borrowerId,
            @RequestParam(defaultValue = "") String phone
    ) {
        return ok(loanService.borrowerReport(borrowerId, phone));
    }

    @GetMapping("/date-report")
    public ResponseDO dateReport(
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.dateReport(from, to));
    }

    @GetMapping("/dashboard")
    public ResponseDO dashboard(
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.dashboard(from, to));
    }

    @GetMapping("/payments")
    public ResponseDO payments(
            @RequestParam(defaultValue = "") String term,
            @RequestParam(required = false) Long borrowerId,
            @RequestParam(defaultValue = "") String from,
            @RequestParam(defaultValue = "") String to
    ) {
        return ok(loanService.paymentHistory(term, borrowerId, from, to));
    }

    @GetMapping("/{id}/collections")
    public ResponseDO collections(@PathVariable long id) {
        return ok(loanService.collections(id));
    }

    @PostMapping("/{id}/collect")
    public ResponseDO collect(@PathVariable long id, @RequestBody CollectRequest request) {
        return ok(loanService.collect(id, request));
    }

    private ResponseDO ok(Object data) {
        ResponseDO response = new ResponseDO();
        response.setSuccess(true);
        response.setData(data);
        return response;
    }
}
