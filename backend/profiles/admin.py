from django.contrib import admin

from .models import PhoneOTP, PrestataireDocument, Profile


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "prestataire_type",
        "phone",
        "is_phone_verified",
        "location",
        "is_blocked",
        "is_verified",
        "updated_at",
    )
    list_filter = ("prestataire_type", "is_phone_verified", "is_blocked", "is_verified")
    search_fields = ("user__email", "phone", "location", "company_name")
    raw_id_fields = ("user",)


@admin.register(PrestataireDocument)
class PrestataireDocumentAdmin(admin.ModelAdmin):
    list_display = ("profile", "uploaded_at")
    search_fields = ("profile__user__email",)
    raw_id_fields = ("profile",)


@admin.register(PhoneOTP)
class PhoneOTPAdmin(admin.ModelAdmin):
    list_display = ("profile", "code", "expires_at", "attempts", "is_used", "updated_at")
    list_filter = ("is_used",)
    search_fields = ("profile__user__email", "profile__phone")
    raw_id_fields = ("profile",)
