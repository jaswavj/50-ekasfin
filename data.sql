/*
SQLyog Community v13.3.1 (64 bit)
MySQL - 8.4.7 : Database - ekasfin
*********************************************************************
*/

/*!40101 SET NAMES utf8 */;

/*!40101 SET SQL_MODE=''*/;

/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
CREATE DATABASE /*!32312 IF NOT EXISTS*/`ekasfin` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `ekasfin`;

/*Table structure for table `acc_banks` */

DROP TABLE IF EXISTS `acc_banks`;

CREATE TABLE `acc_banks` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `account_no` varchar(64) DEFAULT NULL,
  `ifsc` varchar(32) DEFAULT NULL,
  `branch_name` varchar(120) DEFAULT NULL,
  `opening_balance` decimal(12,2) NOT NULL DEFAULT '0.00',
  `opening_date` date DEFAULT NULL,
  `is_active` int NOT NULL DEFAULT '1',
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `acc_banks` */

insert  into `acc_banks`(`id`,`name`,`account_no`,`ifsc`,`branch_name`,`opening_balance`,`opening_date`,`is_active`,`uid`,`branch_id`,`created_at`) values 
(1,'SBI','898987455','SBIN00052','Nager',15000.00,'2026-12-19',1,1,1,'2026-12-19 20:04:42'),
(2,'CANARA','7854785','','',10000.00,'2026-12-19',1,1,1,'2026-12-19 20:10:46');

/*Table structure for table `acc_day_end` */

DROP TABLE IF EXISTS `acc_day_end`;

CREATE TABLE `acc_day_end` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `close_date` date NOT NULL,
  `opening_cash` decimal(12,2) NOT NULL DEFAULT '0.00',
  `cash_in` decimal(12,2) NOT NULL DEFAULT '0.00',
  `cash_out` decimal(12,2) NOT NULL DEFAULT '0.00',
  `closing_cash` decimal(12,2) NOT NULL DEFAULT '0.00',
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `closed_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_acc_day` (`close_date`,`branch_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `acc_day_end` */

insert  into `acc_day_end`(`id`,`close_date`,`opening_cash`,`cash_in`,`cash_out`,`closing_cash`,`uid`,`branch_id`,`closed_at`) values 
(1,'2026-12-19',0.00,5000.00,4000.00,1000.00,1,1,'2026-12-19 20:29:17');

/*Table structure for table `acc_entries` */

DROP TABLE IF EXISTS `acc_entries`;

CREATE TABLE `acc_entries` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `voucher_id` int NOT NULL,
  `account_code` varchar(24) NOT NULL,
  `bank_id` int DEFAULT NULL,
  `particular` varchar(255) DEFAULT NULL,
  `debit` decimal(12,2) NOT NULL DEFAULT '0.00',
  `credit` decimal(12,2) NOT NULL DEFAULT '0.00',
  `branch_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_acc_ent_vch` (`voucher_id`),
  KEY `idx_acc_ent_ac` (`account_code`,`bank_id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `acc_entries` */

insert  into `acc_entries`(`id`,`voucher_id`,`account_code`,`bank_id`,`particular`,`debit`,`credit`,`branch_id`) values 
(1,1,'BANK',1,'Opening balance',15000.00,0.00,1),
(2,1,'OPENING',NULL,'SBI',0.00,15000.00,1),
(3,2,'CASH',NULL,'Collection EK001 · jaswa - aa',5000.00,0.00,1),
(4,2,'COLLECTION',NULL,'Collection EK001 · jaswa - aa',0.00,5000.00,1),
(5,3,'BANK',2,'Opening balance',10000.00,0.00,1),
(6,3,'OPENING',NULL,'CANARA',0.00,10000.00,1),
(7,4,'BANK',1,'Collection EK001 · jaswa - q',6000.00,0.00,1),
(8,4,'COLLECTION',NULL,'Collection EK001 · jaswa - q',0.00,6000.00,1),
(9,5,'BANK',2,'Cash deposited to CANARA',2000.00,0.00,1),
(10,5,'CASH',NULL,'Cash deposited to CANARA',0.00,2000.00,1),
(11,6,'BANK',1,'Cash deposited to SBI - cv',2000.00,0.00,1),
(12,6,'CASH',NULL,'Cash deposited to SBI - cv',0.00,2000.00,1);

/*Table structure for table `acc_vouchers` */

DROP TABLE IF EXISTS `acc_vouchers`;

CREATE TABLE `acc_vouchers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `voucher_no` varchar(32) NOT NULL,
  `voucher_date` date NOT NULL,
  `voucher_type` varchar(24) NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `narration` varchar(500) DEFAULT NULL,
  `head` varchar(80) DEFAULT NULL,
  `pay_mode` varchar(16) DEFAULT NULL,
  `bank_id` int DEFAULT NULL,
  `bank_id_to` int DEFAULT NULL,
  `ref_type` varchar(32) DEFAULT NULL,
  `ref_id` int DEFAULT NULL,
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_acc_vch_date` (`voucher_date`),
  KEY `idx_acc_vch_ref` (`ref_type`,`ref_id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `acc_vouchers` */

insert  into `acc_vouchers`(`id`,`voucher_no`,`voucher_date`,`voucher_type`,`amount`,`narration`,`head`,`pay_mode`,`bank_id`,`bank_id_to`,`ref_type`,`ref_id`,`uid`,`branch_id`,`created_at`) values 
(1,'ACC0001','2026-12-19','OPENING',15000.00,'Opening balance - SBI','Opening','BANK',1,NULL,'BANK',1,1,1,'2026-12-19 20:04:42'),
(2,'ACC0002','2026-12-19','COLLECTION',5000.00,'Collection EK001 · jaswa - aa','Collection','CASH',NULL,NULL,'COLLECTION',1,1,1,'2026-12-19 20:10:23'),
(3,'ACC0003','2026-12-19','OPENING',10000.00,'Opening balance - CANARA','Opening','BANK',2,NULL,'BANK',2,1,1,'2026-12-19 20:10:46'),
(4,'ACC0004','2026-12-19','COLLECTION',6000.00,'Collection EK001 · jaswa - q','Collection','BANK',1,NULL,'COLLECTION',2,1,1,'2026-12-19 20:11:20'),
(5,'ACC0005','2026-12-19','CASH_DEPOSIT',2000.00,'Cash deposited to CANARA','Cash deposit','CASH',2,2,'CASH_DEPOSIT',NULL,1,1,'2026-12-19 20:25:37'),
(6,'ACC0006','2026-12-19','CASH_DEPOSIT',2000.00,'Cash deposited to SBI - cv','Cash deposit','CASH',1,1,'CASH_DEPOSIT',NULL,1,1,'2026-12-19 20:26:51');

/*Table structure for table `borrowers` */

DROP TABLE IF EXISTS `borrowers`;

CREATE TABLE `borrowers` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `phone` varchar(32) NOT NULL,
  `address` text,
  `id_type` varchar(64) DEFAULT NULL,
  `id_no` varchar(64) DEFAULT NULL,
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_borrower_phone` (`phone`),
  KEY `idx_borrower_name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `borrowers` */

insert  into `borrowers`(`id`,`name`,`phone`,`address`,`id_type`,`id_no`,`uid`,`branch_id`,`created_at`) values 
(1,'jaswa','8667214152','jj','Aadhaar','pow9292929',1,1,'2026-12-19 20:06:09');

/*Table structure for table `company_details` */

DROP TABLE IF EXISTS `company_details`;

CREATE TABLE `company_details` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `shop_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `address` text,
  `gstin` varchar(255) DEFAULT NULL,
  `print_type` int NOT NULL DEFAULT '0',
  `bank_details` varchar(255) DEFAULT NULL,
  `barcode_printer` varchar(255) DEFAULT NULL,
  `billing_type` int NOT NULL DEFAULT '1',
  `barcode_per_row` int NOT NULL DEFAULT '1',
  `barcode_width_mm` int NOT NULL DEFAULT '50',
  `barcode_height_mm` int NOT NULL DEFAULT '30',
  `printer_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `thermal_print_type` int DEFAULT '1' COMMENT '1=local,2=cloud',
  `thermal_txt_file` int DEFAULT '1' COMMENT '1=txt file in bill folder',
  `is_editable_price` int NOT NULL DEFAULT '1',
  `branch_code` varchar(64) DEFAULT NULL,
  `is_tax` int NOT NULL DEFAULT '1',
  `is_enable_commission` int NOT NULL DEFAULT '1',
  `is_loyalty` int NOT NULL DEFAULT '0',
  `loyalty_percent` double(10,3) NOT NULL DEFAULT '0.000',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `company_details` */

insert  into `company_details`(`id`,`shop_name`,`address`,`gstin`,`print_type`,`bank_details`,`barcode_printer`,`billing_type`,`barcode_per_row`,`barcode_width_mm`,`barcode_height_mm`,`printer_name`,`thermal_print_type`,`thermal_txt_file`,`is_editable_price`,`branch_code`,`is_tax`,`is_enable_commission`,`is_loyalty`,`loyalty_percent`) values 
(1,'1st branch','Address','ASDFFD223SDDDDF',2,'Bank Details','AP4909',1,3,50,30,'',1,0,0,'1',1,1,1,1.000);

/*Table structure for table `heading` */

DROP TABLE IF EXISTS `heading`;

CREATE TABLE `heading` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `head1` varchar(255) DEFAULT NULL,
  `head2` varchar(255) DEFAULT NULL,
  `head3` varchar(255) DEFAULT NULL,
  `active` int DEFAULT '0',
  `starting_date` date DEFAULT NULL,
  `is_active` tinyint NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=latin1;

/*Data for the table `heading` */

insert  into `heading`(`id`,`head1`,`head2`,`head3`,`active`,`starting_date`,`is_active`) values 
(1,'Category','Brand','Product',5,'2026-12-19',1);

/*Table structure for table `loan_collections` */

DROP TABLE IF EXISTS `loan_collections`;

CREATE TABLE `loan_collections` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `loan_id` int NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `collected_on` date NOT NULL,
  `notes` text,
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `pay_mode` varchar(16) DEFAULT 'CASH',
  `bank_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_collection_loan` (`loan_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `loan_collections` */

insert  into `loan_collections`(`id`,`loan_id`,`amount`,`collected_on`,`notes`,`uid`,`branch_id`,`created_at`,`pay_mode`,`bank_id`) values 
(1,1,5000.00,'2026-12-19','aa',1,1,'2026-12-19 20:10:23','CASH',NULL),
(2,1,6000.00,'2026-12-19','q',1,1,'2026-12-19 20:11:20','BANK',1);

/*Table structure for table `loan_documents` */

DROP TABLE IF EXISTS `loan_documents`;

CREATE TABLE `loan_documents` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `loan_id` int NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `stored_name` varchar(255) NOT NULL,
  `content_type` varchar(80) DEFAULT NULL,
  `file_size` int NOT NULL DEFAULT '0',
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_loan_docs` (`loan_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `loan_documents` */

insert  into `loan_documents`(`id`,`loan_id`,`file_name`,`stored_name`,`content_type`,`file_size`,`uid`,`branch_id`,`created_at`) values 
(1,1,'a2de1c30-d35c-40f2-8bbf-1c8905273394_compressed_2.jpg','11671c60e3104803ae425f3189e72dc9.jpg','image/jpeg',97483,1,1,'2026-12-19 20:23:13'),
(2,1,'images__1_.jpg','a0c55695e26141a987ef0ff217104dd0.jpg','image/jpeg',24889,1,1,'2026-12-19 20:23:13'),
(3,1,'images__2_.jpg','e6e86d8dcc7a44c4ad1e37f084e068d9.jpg','image/jpeg',91112,1,1,'2026-12-19 20:23:13'),
(4,1,'images.jpg','9ebaf2b0e59343559a4a490c17156393.jpg','image/jpeg',53306,1,1,'2026-12-19 20:23:13'),
(5,1,'lionel-messi.jpg','39a07dc1155d46af97d635579f4378e7.jpg','image/jpeg',60429,1,1,'2026-12-19 20:23:13');

/*Table structure for table `loans` */

DROP TABLE IF EXISTS `loans`;

CREATE TABLE `loans` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `loan_no` varchar(32) DEFAULT NULL,
  `borrower_id` int NOT NULL,
  `borrower_name` varchar(255) NOT NULL,
  `phone` varchar(32) NOT NULL,
  `address` text,
  `id_type` varchar(64) DEFAULT NULL,
  `id_no` varchar(64) DEFAULT NULL,
  `nominee_name` varchar(255) DEFAULT NULL,
  `nominee_phone` varchar(32) DEFAULT NULL,
  `nominee_address` text,
  `loan_amount` decimal(12,2) NOT NULL,
  `collection_type` varchar(16) NOT NULL,
  `collection_day` int DEFAULT NULL,
  `installment_count` int NOT NULL,
  `installment_amount` decimal(12,2) NOT NULL,
  `total_amount` decimal(12,2) NOT NULL,
  `issue_date` date NOT NULL,
  `notes` text,
  `uid` int DEFAULT NULL,
  `branch_id` int DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_loan_no` (`loan_no`),
  KEY `idx_loan_borrower` (`borrower_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `loans` */

insert  into `loans`(`id`,`loan_no`,`borrower_id`,`borrower_name`,`phone`,`address`,`id_type`,`id_no`,`nominee_name`,`nominee_phone`,`nominee_address`,`loan_amount`,`collection_type`,`collection_day`,`installment_count`,`installment_amount`,`total_amount`,`issue_date`,`notes`,`uid`,`branch_id`,`created_at`) values 
(1,'EK001',1,'jaswa','8667214152','jj','Aadhaar','pow9292929','sas','2123113123','3asdasd',100000.00,'monthly',20,10,11000.00,110000.00,'2026-12-19','aa',1,1,'2026-12-19 20:06:09');

/*Table structure for table `user_modules` */

DROP TABLE IF EXISTS `user_modules`;

CREATE TABLE `user_modules` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `module_name` varchar(255) NOT NULL,
  `is_group` int NOT NULL DEFAULT '1',
  `group_id` int NOT NULL DEFAULT '0',
  `is_active` int NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=200 DEFAULT CHARSET=latin1;

/*Data for the table `user_modules` */

insert  into `user_modules`(`id`,`module_name`,`is_group`,`group_id`,`is_active`) values 
(1,'New Loan Application',1,0,1),
(2,'Collection Sheet',1,0,1),
(3,'Member profile view',1,0,1),
(4,'Loan Report',1,0,1),
(5,'Payment History',1,0,1),
(6,'Accounts',1,0,1),
(7,'Admin',1,0,1),
(61,'Bank Master',0,6,1),
(62,'Expense Entry',0,6,1),
(63,'Cash Deposit',0,6,1),
(64,'Bank Transfer',0,6,1),
(65,'Cash Book',0,6,1),
(66,'Bank Book',0,6,1),
(67,'Ledger',0,6,1),
(68,'Day End',0,6,1),
(142,'Create User',0,7,1),
(143,'User Permission',0,7,1),
(147,'Company Details',0,7,1);

/*Table structure for table `user_permission` */

DROP TABLE IF EXISTS `user_permission`;

CREATE TABLE `user_permission` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `module_id` int NOT NULL,
  `uid` int NOT NULL,
  `date` date DEFAULT NULL,
  `time` time DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `mod` (`module_id`),
  KEY `uid` (`uid`)
) ENGINE=InnoDB AUTO_INCREMENT=508 DEFAULT CHARSET=latin1;

/*Data for the table `user_permission` */

insert  into `user_permission`(`id`,`module_id`,`uid`,`date`,`time`) values 
(343,142,3,'2026-12-01','11:23:35'),
(344,143,3,'2026-12-01','11:23:35'),
(371,7,3,'2026-12-01','11:23:35'),
(372,147,3,'2026-12-01','11:23:35'),
(447,1,2,'2026-12-10','23:12:04'),
(448,1,3,'2026-12-10','23:12:04'),
(450,2,2,'2026-12-10','23:22:08'),
(451,2,3,'2026-12-10','23:22:08'),
(461,3,2,'2026-12-10','23:29:20'),
(462,3,3,'2026-12-10','23:29:20'),
(464,4,2,'2026-12-10','23:32:20'),
(465,4,3,'2026-12-10','23:32:20'),
(466,1,1,'2026-12-10','23:38:00'),
(467,2,1,'2026-12-10','23:38:00'),
(468,3,1,'2026-12-10','23:38:00'),
(469,4,1,'2026-12-10','23:38:00'),
(470,1,1,'2026-12-10','23:38:00'),
(471,2,1,'2026-12-10','23:38:00'),
(472,7,1,'2026-12-10','23:38:00'),
(473,142,1,'2026-12-10','23:38:00'),
(474,143,1,'2026-12-10','23:38:00'),
(475,147,1,'2026-12-10','23:38:00'),
(476,3,1,'2026-12-10','23:38:00'),
(477,4,1,'2026-12-10','23:38:00'),
(478,5,1,'2026-12-10','23:52:49'),
(479,5,2,'2026-12-10','23:52:49'),
(480,5,3,'2026-12-10','23:52:49'),
(481,6,1,'2026-12-19','20:04:04'),
(482,6,2,'2026-12-19','20:04:04'),
(483,6,3,'2026-12-19','20:04:04'),
(484,61,1,'2026-12-19','20:04:04'),
(485,61,2,'2026-12-19','20:04:04'),
(486,61,3,'2026-12-19','20:04:04'),
(487,62,1,'2026-12-19','20:04:04'),
(488,62,2,'2026-12-19','20:04:04'),
(489,62,3,'2026-12-19','20:04:04'),
(490,63,1,'2026-12-19','20:04:04'),
(491,63,2,'2026-12-19','20:04:04'),
(492,63,3,'2026-12-19','20:04:04'),
(493,64,1,'2026-12-19','20:04:04'),
(494,64,2,'2026-12-19','20:04:04'),
(495,64,3,'2026-12-19','20:04:04'),
(496,65,1,'2026-12-19','20:04:04'),
(497,65,2,'2026-12-19','20:04:04'),
(498,65,3,'2026-12-19','20:04:04'),
(499,66,1,'2026-12-19','20:04:04'),
(500,66,2,'2026-12-19','20:04:04'),
(501,66,3,'2026-12-19','20:04:04'),
(502,67,1,'2026-12-19','20:04:04'),
(503,67,2,'2026-12-19','20:04:04'),
(504,67,3,'2026-12-19','20:04:04'),
(505,68,1,'2026-12-19','20:04:04'),
(506,68,2,'2026-12-19','20:04:04'),
(507,68,3,'2026-12-19','20:04:04');

/*Table structure for table `users` */

DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `user_name` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `is_active` int DEFAULT '1',
  `fullName` varchar(255) DEFAULT NULL,
  `disc_per` int DEFAULT '100',
  `branch_id` int DEFAULT NULL,
  `is_admin` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=latin1;

/*Data for the table `users` */

insert  into `users`(`id`,`user_name`,`password`,`is_active`,`fullName`,`disc_per`,`branch_id`,`is_admin`) values 
(1,'admin','aecbf9a63cec1e93327dfc212f31acdb31c4f5d10bedccf8fbb8b042a6f0f39155797bdd04517905ae5d98b69fdc452cdb61b018e10939740ec96f36e133d639',1,'admin',100,1,1),
(2,'demo','3c9909afec25354d551dae21590bb26e38d53f2173b8d3dc3eee4c047e7ab1c1eb8b85103e3be7ba613b31bb5c9c36214dc9f14a42fd7a2fdb84856bca5c44c2',1,'demo',100,1,0),
(3,'admin','aecbf9a63cec1e93327dfc212f31acdb31c4f5d10bedccf8fbb8b042a6f0f39155797bdd04517905ae5d98b69fdc452cdb61b018e10939740ec96f36e133d639',1,'admin',100,2,1);

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
