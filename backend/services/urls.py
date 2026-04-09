from django.urls import path

from services import views

urlpatterns = [
    path("services/", views.ServiceListCreateView.as_view()),
    path("services/<int:pk>/", views.ServiceDetailView.as_view()),
    path("requests/", views.ServiceRequestListCreateView.as_view()),
    path("requests/<int:pk>/", views.ServiceRequestUpdateView.as_view()),
    path("prestataire/dashboard/", views.PrestataireDashboardView.as_view()),
    path("payments/pay/", views.PaymentPayView.as_view()),
    path("payments/prestataire/", views.PaymentPrestataireListView.as_view()),
    path("payments/release/", views.PaymentReleaseView.as_view()),
    path("payments/", views.PaymentAdminListView.as_view()),
    path("reviews/", views.ReviewListCreateView.as_view()),
]
