from django.db import transaction
from django.db.models import Q, Sum
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from services.models import Payment, Review, Service, ServiceImage, ServiceRequest
from services.payments import compute_commission
from services.permissions import (
    AllowReadOnlyOrVerifiedPrestataireOwner,
    IsAdminRole,
    IsClient,
    IsVerifiedPrestataire,
    is_client,
    is_verified_prestataire,
    user_has_role,
)
from services.serializers import (
    PaySimulationSerializer,
    PaymentAdminSerializer,
    PaymentReleaseSerializer,
    PaymentSummarySerializer,
    ReviewSerializer,
    ServiceListDetailSerializer,
    ServiceRequestCreateSerializer,
    ServiceRequestSerializer,
    ServiceRequestStatusSerializer,
    ServiceWriteSerializer,
    validate_image_files,
)
from roles.constants import PRESTATAIRE


class ServiceListCreateView(generics.ListCreateAPIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAuthenticated(), IsVerifiedPrestataire()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ServiceWriteSerializer
        return ServiceListDetailSerializer

    def get_queryset(self):
        qs = Service.objects.select_related("user").prefetch_related("images")
        user = self.request.user
        mine = self.request.query_params.get("mine") in ("1", "true", "yes")
        if (
            mine
            and user.is_authenticated
            and user_has_role(user, PRESTATAIRE)
        ):
            qs = qs.filter(user=user)
        else:
            qs = qs.filter(is_active=True)

        search = self.request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(name__icontains=search)
        category = self.request.query_params.get("category", "").strip()
        if category:
            qs = qs.filter(category__iexact=category)
        city = self.request.query_params.get("city", "").strip()
        if city:
            qs = qs.filter(city__iexact=city)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["request"] = self.request
        return ctx

    def create(self, request, *args, **kwargs):
        files = request.FILES.getlist("images")
        validate_image_files(files)
        ser = ServiceWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        service = ser.save(user=request.user)
        for f in files:
            ServiceImage.objects.create(service=service, image=f)
        out = ServiceListDetailSerializer(service, context=self.get_serializer_context())
        return Response(out.data, status=status.HTTP_201_CREATED)


class ServiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [AllowReadOnlyOrVerifiedPrestataireOwner]
    lookup_field = "pk"

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return ServiceWriteSerializer
        return ServiceListDetailSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Service.objects.select_related("user").prefetch_related("images")
        if user.is_authenticated:
            return qs.filter(Q(is_active=True) | Q(user=user))
        return qs.filter(is_active=True)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["request"] = self.request
        return ctx

    def perform_update(self, serializer):
        instance = serializer.save()
        files = self.request.FILES.getlist("images")
        if files:
            validate_image_files(files)
            instance.images.all().delete()
            for f in files:
                ServiceImage.objects.create(service=instance, image=f)


class ServiceRequestListCreateView(generics.ListCreateAPIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsClient()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ServiceRequestCreateSerializer
        return ServiceRequestSerializer

    def get_queryset(self):
        user = self.request.user
        qs = ServiceRequest.objects.select_related(
            "service",
            "client",
            "service__user",
            "payment",
        )
        p = is_verified_prestataire(user)
        c = is_client(user)
        if p and c:
            return qs.filter(Q(service__user=user) | Q(client=user))
        if p:
            return qs.filter(service__user=user)
        if c:
            return qs.filter(client=user)
        return ServiceRequest.objects.none()


class ServiceRequestUpdateView(generics.UpdateAPIView):
    serializer_class = ServiceRequestStatusSerializer
    permission_classes = [IsAuthenticated, IsVerifiedPrestataire]
    http_method_names = ["put", "options", "head"]

    def get_queryset(self):
        user = self.request.user
        return ServiceRequest.objects.filter(service__user=user).select_related(
            "service",
            "client",
            "payment",
        )


class PrestataireDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsVerifiedPrestataire]

    def get(self, request):
        user = request.user
        qs = ServiceRequest.objects.filter(service__user=user).select_related(
            "service",
            "client",
            "payment",
        )

        earnings = Payment.objects.filter(
            prestataire=user,
            status__in=(Payment.Status.PAID, Payment.Status.RELEASED),
        ).aggregate(total=Sum("amount_prestataire"))["total"]
        if earnings is None:
            earnings = 0

        stats = {
            "total": qs.count(),
            "pending": qs.filter(status=ServiceRequest.Status.PENDING).count(),
            "accepted": qs.filter(status=ServiceRequest.Status.ACCEPTED).count(),
            "rejected": qs.filter(status=ServiceRequest.Status.REJECTED).count(),
            "paid": qs.filter(status=ServiceRequest.Status.PAID).count(),
            "in_progress": qs.filter(status=ServiceRequest.Status.IN_PROGRESS).count(),
            "completed": qs.filter(status=ServiceRequest.Status.COMPLETED).count(),
            "earnings_net": str(earnings),
        }
        ser = ServiceRequestSerializer(
            qs,
            many=True,
            context={"request": request},
        )
        pay_qs = (
            Payment.objects.filter(prestataire=user)
            .select_related("service_request", "client")
            .order_by("-created_at")[:100]
        )
        pay_ser = PaymentAdminSerializer(
            pay_qs,
            many=True,
            context={"request": request},
        )
        return Response(
            {"stats": stats, "requests": ser.data, "payments": pay_ser.data},
        )


class ReviewListCreateView(generics.ListCreateAPIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAuthenticated(), IsClient()]

    serializer_class = ReviewSerializer

    def get_queryset(self):
        qs = Review.objects.select_related("user", "service").order_by("-created_at")
        sid = self.request.query_params.get("service")
        if sid and str(sid).isdigit():
            qs = qs.filter(service_id=int(sid))
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["request"] = self.request
        return ctx


class PaymentPayView(APIView):
    """Simulation : enregistre un paiement et passe la demande au statut « payée »."""

    permission_classes = [IsAuthenticated, IsClient]

    def post(self, request):
        ser = PaySimulationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        rid = ser.validated_data["service_request_id"]
        amount_total = ser.validated_data["amount_total"]

        with transaction.atomic():
            try:
                req = (
                    ServiceRequest.objects.select_for_update()
                    .select_related("service", "service__user", "client")
                    .get(pk=rid)
                )
            except ServiceRequest.DoesNotExist as exc:
                raise ValidationError(
                    {"service_request_id": "Demande introuvable."},
                ) from exc

            if req.client_id != request.user.id:
                raise ValidationError({"detail": "Cette demande ne vous appartient pas."})

            if req.status != ServiceRequest.Status.ACCEPTED:
                raise ValidationError(
                    {
                        "detail": (
                            "Le paiement n’est possible que lorsque la demande est acceptée "
                            "par le prestataire."
                        ),
                    },
                )

            if Payment.objects.filter(service_request=req).exists():
                raise ValidationError(
                    {"detail": "Un paiement existe déjà pour cette demande."},
                )

            commission, amount_prestataire = compute_commission(amount_total)

            Payment.objects.create(
                service_request=req,
                client=req.client,
                prestataire=req.service.user,
                amount_total=amount_total,
                commission=commission,
                amount_prestataire=amount_prestataire,
                status=Payment.Status.PAID,
            )
            req.status = ServiceRequest.Status.PAID
            req.save(update_fields=["status"])

        req.refresh_from_db()
        out = PaymentSummarySerializer(req.payment, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)


class PaymentPrestataireListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsVerifiedPrestataire]
    serializer_class = PaymentAdminSerializer

    def get_queryset(self):
        return (
            Payment.objects.filter(prestataire=self.request.user)
            .select_related("service_request", "client", "prestataire")
            .order_by("-created_at")
        )


class PaymentAdminListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminRole]
    serializer_class = PaymentAdminSerializer

    def get_queryset(self):
        return Payment.objects.select_related(
            "service_request",
            "client",
            "prestataire",
        ).order_by("-created_at")


class PaymentReleaseView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request):
        ser = PaymentReleaseSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        pid = ser.validated_data["payment_id"]

        with transaction.atomic():
            try:
                payment = Payment.objects.select_for_update().get(pk=pid)
            except Payment.DoesNotExist as exc:
                raise ValidationError({"payment_id": "Paiement introuvable."}) from exc

            if payment.status != Payment.Status.PAID:
                raise ValidationError(
                    {
                        "detail": (
                            "Seuls les paiements au statut « payé » peuvent être libérés."
                        ),
                    },
                )
            payment.status = Payment.Status.RELEASED
            payment.save(update_fields=["status"])

        out = PaymentSummarySerializer(payment, context={"request": request})
        return Response(out.data, status=status.HTTP_200_OK)
