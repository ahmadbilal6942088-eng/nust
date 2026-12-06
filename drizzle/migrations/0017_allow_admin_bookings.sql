DROP TRIGGER IF EXISTS bookings_no_admin_renter ON public.bookings;
COMMENT ON FUNCTION public.guard_admin_booking() IS 'DEPRECATED: platform owners may now book bikes';