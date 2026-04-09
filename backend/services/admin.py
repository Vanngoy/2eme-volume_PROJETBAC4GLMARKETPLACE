from django.contrib import admin

from services.models import Payment, Review, Service, ServiceImage, ServiceRequest


class ServiceImageInline(admin.TabularInline):
    model = ServiceImage
    extra = 0


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "city", "category", "price", "is_active", "created_at")
    list_filter = ("is_active", "city", "category")
    search_fields = ("name", "user__email")
    inlines = [ServiceImageInline]


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "service", "client", "status", "created_at")
    list_filter = ("status",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "service_request",
        "client",
        "prestataire",
        "amount_total",
        "commission",
        "amount_prestataire",
        "status",
        "created_at",
    )
    list_filter = ("status",)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("service", "user", "rating", "created_at")
