-- Amounts recorded before this migration are taken to be in USD.
-- Lebanese pounds need more digits than the original DECIMAL(10, 2).

ALTER TABLE plans
    MODIFY price DECIMAL(14, 2) NOT NULL,
    ADD COLUMN currency ENUM('USD', 'LBP') NOT NULL DEFAULT 'USD' AFTER price;

ALTER TABLE subscriptions
    MODIFY price DECIMAL(14, 2) NOT NULL,
    ADD COLUMN currency ENUM('USD', 'LBP') NOT NULL DEFAULT 'USD' AFTER price;

ALTER TABLE payments
    MODIFY amount DECIMAL(14, 2) NOT NULL COMMENT 'taken off the debt, in the currency of the subscription',
    ADD COLUMN paid_amount DECIMAL(14, 2) NOT NULL DEFAULT 0 COMMENT 'money received' AFTER amount,
    ADD COLUMN paid_currency ENUM('USD', 'LBP') NOT NULL DEFAULT 'USD' AFTER paid_amount,
    ADD COLUMN exchange_rate INT UNSIGNED NULL COMMENT 'LBP per USD, when the currencies differ' AFTER paid_currency;

UPDATE payments SET paid_amount = amount;
