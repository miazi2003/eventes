import { Router } from "express";
import { requireRole } from "../middlewares/require-role.js";
import { dashboardRoutes } from "../modules/dashboard/dashboard.route.js";
import { userRoutes } from "../modules/user/user.route.js";
import { eventRoutes } from "../modules/event/event.route.js";
import { bookingRoutes, organizerBookingRoutes } from "../modules/booking/booking.route.js";
import { paymentRoutes, adminPaymentRoutes } from "../modules/payment/payment.route.js";

export const apiRoutes = Router();
apiRoutes.use(paymentRoutes);
apiRoutes.use(organizerBookingRoutes);
apiRoutes.use("/private/admin", requireRole("admin"));
apiRoutes.use(dashboardRoutes);
apiRoutes.use(userRoutes);
apiRoutes.use(adminPaymentRoutes);
apiRoutes.use(eventRoutes);
apiRoutes.use(bookingRoutes);
