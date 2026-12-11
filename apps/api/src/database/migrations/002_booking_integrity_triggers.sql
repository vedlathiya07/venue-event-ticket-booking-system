-- 002_booking_integrity_triggers.sql
-- Enforce strict integer types on bookings numeric columns in SQLite

CREATE TRIGGER IF NOT EXISTS trg_bookings_integer_insert
BEFORE INSERT ON bookings
BEGIN
  SELECT CASE
    WHEN typeof(NEW.tickets) != 'integer'
      OR typeof(NEW.ticket_price_at_booking) != 'integer'
      OR typeof(NEW.total_price) != 'integer'
    THEN RAISE(ABORT, 'Booking quantity and prices must be integers')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_bookings_integer_update
BEFORE UPDATE ON bookings
BEGIN
  SELECT CASE
    WHEN typeof(NEW.tickets) != 'integer'
      OR typeof(NEW.ticket_price_at_booking) != 'integer'
      OR typeof(NEW.total_price) != 'integer'
    THEN RAISE(ABORT, 'Booking quantity and prices must be integers')
  END;
END;
