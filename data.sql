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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `borrowers` */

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
(1,'Category','Brand','Product',5,'2026-12-09',1);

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
  PRIMARY KEY (`id`),
  KEY `idx_collection_loan` (`loan_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `loan_collections` */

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

/*Data for the table `loans` */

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
(2,'Loan Tracker',1,0,1),
(3,'Borrower Report',1,0,1),
(4,'Loan Report',1,0,1),
(5,'Payment History',1,0,1),
(7,'Admin',1,0,1),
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
) ENGINE=InnoDB AUTO_INCREMENT=495 DEFAULT CHARSET=latin1;

/*Data for the table `user_permission` */

insert  into `user_permission`(`id`,`module_id`,`uid`,`date`,`time`) values 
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
(481,1,4,'2026-12-12','12:01:30'),
(482,2,4,'2026-12-12','12:01:30'),
(483,3,4,'2026-12-12','12:01:30'),
(484,4,4,'2026-12-12','12:01:30'),
(485,5,4,'2026-12-12','12:01:30'),
(486,1,4,'2026-12-12','12:01:31'),
(487,2,4,'2026-12-12','12:01:31'),
(488,3,4,'2026-12-12','12:01:31'),
(489,4,4,'2026-12-12','12:01:31'),
(490,5,4,'2026-12-12','12:01:31'),
(491,142,4,'2026-12-12','12:01:31'),
(492,143,4,'2026-12-12','12:01:31'),
(493,147,4,'2026-12-12','12:01:31'),
(494,7,4,'2026-12-12','12:01:31');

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
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=latin1;

/*Data for the table `users` */

insert  into `users`(`id`,`user_name`,`password`,`is_active`,`fullName`,`disc_per`,`branch_id`,`is_admin`) values 
(1,'admin','aecbf9a63cec1e93327dfc212f31acdb31c4f5d10bedccf8fbb8b042a6f0f39155797bdd04517905ae5d98b69fdc452cdb61b018e10939740ec96f36e133d639',1,'admin',100,1,1),
(4,'ekas','3c9909afec25354d551dae21590bb26e38d53f2173b8d3dc3eee4c047e7ab1c1eb8b85103e3be7ba613b31bb5c9c36214dc9f14a42fd7a2fdb84856bca5c44c2',1,'ekas',100,1,0);

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
