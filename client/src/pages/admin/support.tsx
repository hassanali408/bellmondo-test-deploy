import AdminLayout from "@/components/layout/AdminLayout";
import SupportTickets from "@/components/admin/SupportTickets";

export default function AdminSupportPage() {
  return (
    <AdminLayout 
      title="Support Tickets" 
      description="Manage user support requests and admin escalations"
    >
      <SupportTickets />
    </AdminLayout>
  );
}