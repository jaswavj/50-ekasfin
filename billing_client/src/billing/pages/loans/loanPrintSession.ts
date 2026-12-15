import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { adminApi, adminData } from '../../../api/admin/admin-api-service';
import billingConfig from '../../../billingConfig';
import { RootState } from '../../../state/store';

export type LoanPrintCompany = {
  shopName: string;
  address: string;
  gstin: string;
  branchCode: string;
};

export const useLoanPrintSession = (onClose: () => void) => {
  const login = useSelector((s: RootState) => s.loginData);
  const [company, setCompany] = useState<LoanPrintCompany>({
    shopName: login?.shopName || billingConfig.appName,
    address: '',
    gstin: '',
    branchCode: login?.branchCode || '',
  });
  const closed = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closed.current = false;
    document.body.classList.add('loan-a4-open');

    const finish = () => {
      if (closed.current) return;
      closed.current = true;
      document.body.classList.remove('loan-a4-open');
      onCloseRef.current();
    };

    const afterPrint = () => window.setTimeout(finish, 50);
    window.addEventListener('afterprint', afterPrint);

    let printTimer = 0;
    adminApi.company()
      .then((res) => {
        const row = adminData<LoanPrintCompany>(res);
        if (closed.current || !row) return;
        setCompany({
          shopName: row.shopName || login?.shopName || billingConfig.appName,
          address: row.address || '',
          gstin: row.gstin || '',
          branchCode: row.branchCode || login?.branchCode || '',
        });
      })
      .catch(() => { /* keep login fallback */ })
      .finally(() => {
        if (closed.current) return;
        printTimer = window.setTimeout(() => {
          if (!closed.current) window.print();
        }, 500);
      });

    return () => {
      window.clearTimeout(printTimer);
      window.removeEventListener('afterprint', afterPrint);
      document.body.classList.remove('loan-a4-open');
    };
  }, [login?.shopName, login?.branchCode]);

  return company;
};
