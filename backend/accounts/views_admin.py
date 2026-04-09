from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from accounts.serializers_admin import (
    AdminUserListSerializer,
    BlockUserSerializer,
    VerifyPrestataireSerializer,
)
from roles.constants import CLIENT, PRESTATAIRE
from services.models import Payment, ServiceRequest

User = get_user_model()


class AdminDashboardView(APIView):
    """Indicateurs agrégés : commissions, inscriptions prestataires, activité."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request, *args, **kwargs):
        now = timezone.now()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        paid_statuses = (Payment.Status.PAID, Payment.Status.RELEASED)
        pay_month = Payment.objects.filter(
            created_at__gte=month_start,
            status__in=paid_statuses,
        )
        pay_all = Payment.objects.filter(status__in=paid_statuses)

        agg_month = pay_month.aggregate(
            commissions=Sum("commission"),
            volume=Sum("amount_total"),
        )
        agg_all = pay_all.aggregate(commissions=Sum("commission"))

        def dec_str(v):
            return str(v) if v is not None else "0.00"

        prestataires_pending = (
            User.objects.filter(
                roles__slug=PRESTATAIRE,
                profile__is_verified=False,
            )
            .distinct()
            .count()
        )
        prestataires_verified = (
            User.objects.filter(
                roles__slug=PRESTATAIRE,
                profile__is_verified=True,
            )
            .distinct()
            .count()
        )
        clients_count = User.objects.filter(roles__slug=CLIENT).distinct().count()
        blocked_count = User.objects.filter(profile__is_blocked=True).count()

        mois_fr = (
            "janvier",
            "février",
            "mars",
            "avril",
            "mai",
            "juin",
            "juillet",
            "août",
            "septembre",
            "octobre",
            "novembre",
            "décembre",
        )
        month_label_fr = f"{mois_fr[now.month - 1]} {now.year}"

        stats = {
            "users_total": User.objects.count(),
            "clients_count": clients_count,
            "prestataires_pending": prestataires_pending,
            "prestataires_verified": prestataires_verified,
            "blocked_users": blocked_count,
            "commissions_month": dec_str(agg_month["commissions"]),
            "commissions_all_time": dec_str(agg_all["commissions"]),
            "payments_volume_month": dec_str(agg_month["volume"]),
            "payments_count_month": pay_month.count(),
            "payments_pending_release": Payment.objects.filter(
                status=Payment.Status.PAID,
            ).count(),
            "service_requests_total": ServiceRequest.objects.count(),
        }
        return Response(
            {
                "stats": stats,
                "month_label": month_label_fr,
                "month_start": month_start.isoformat(),
            },
        )


class AdminUserListView(generics.ListAPIView):
    """Liste des utilisateurs (admin)."""

    serializer_class = AdminUserListSerializer
    permission_classes = [IsAuthenticated, IsAdminRole]

    def get_queryset(self):
        return (
            User.objects.all()
            .select_related("profile")
            .prefetch_related("roles", "profile__company_documents")
            .order_by("-date_joined")
        )


class AdminBlockUserView(APIView):
    """Bloquer ou débloquer un utilisateur."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request, *args, **kwargs):
        ser = BlockUserSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        uid = ser.validated_data["user_id"]
        blocked = ser.validated_data["is_blocked"]

        if uid == request.user.id:
            return Response(
                {"detail": "Vous ne pouvez pas modifier votre propre statut de blocage."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            target = User.objects.select_related("profile").get(pk=uid)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        target.profile.is_blocked = blocked
        target.profile.save(update_fields=["is_blocked", "updated_at"])
        return Response(
            {
                "user_id": target.id,
                "email": target.email,
                "is_blocked": target.profile.is_blocked,
            },
            status=status.HTTP_200_OK,
        )


class AdminVerifyPrestataireView(APIView):
    """Valider un prestataire (is_verified = True)."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    @transaction.atomic
    def post(self, request, *args, **kwargs):
        ser = VerifyPrestataireSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        uid = ser.validated_data["user_id"]

        user = User.objects.select_related("profile").get(pk=uid)
        user.profile.is_verified = True
        user.profile.save(update_fields=["is_verified", "updated_at"])
        return Response(
            {
                "user_id": user.id,
                "email": user.email,
                "is_verified": user.profile.is_verified,
            },
            status=status.HTTP_200_OK,
        )
