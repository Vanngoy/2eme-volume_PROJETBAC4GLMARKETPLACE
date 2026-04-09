from django.urls import path

from accounts.views_admin import (
    AdminBlockUserView,
    AdminDashboardView,
    AdminUserListView,
    AdminVerifyPrestataireView,
)

urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("users/", AdminUserListView.as_view(), name="admin-users"),
    path("block-user/", AdminBlockUserView.as_view(), name="admin-block-user"),
    path(
        "verify-prestataire/",
        AdminVerifyPrestataireView.as_view(),
        name="admin-verify-prestataire",
    ),
]
