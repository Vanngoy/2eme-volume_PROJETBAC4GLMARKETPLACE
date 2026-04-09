from django.urls import path

from profiles.views import (
    ProfileMeView,
    RequestPhoneOTPView,
    UploadPrestataireDocumentsView,
    VerifyPhoneOTPView,
)

urlpatterns = [
    path("", ProfileMeView.as_view(), name="profile-me"),
    path("phone-otp/request/", RequestPhoneOTPView.as_view(), name="profile-phone-otp-request"),
    path("phone-otp/verify/", VerifyPhoneOTPView.as_view(), name="profile-phone-otp-verify"),
    path(
        "prestataire-documents/upload/",
        UploadPrestataireDocumentsView.as_view(),
        name="profile-prestataire-documents-upload",
    ),
]
