from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers

from services.models import Payment, Review, Service, ServiceImage, ServiceRequest

User = get_user_model()

MIN_IMAGES = 1
MAX_IMAGES = 4


class PrestataireSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name")


class ServiceImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = ServiceImage
        fields = ("id", "image")

    def get_image(self, obj: ServiceImage):
        request = self.context.get("request")
        url = obj.image.url if obj.image else None
        if url and request is not None:
            return request.build_absolute_uri(url)
        return url


class ServiceListDetailSerializer(serializers.ModelSerializer):
    images = ServiceImageSerializer(many=True, read_only=True)
    prestataire = PrestataireSummarySerializer(source="user", read_only=True)

    class Meta:
        model = Service
        fields = (
            "id",
            "user",
            "name",
            "description",
            "price",
            "category",
            "city",
            "is_active",
            "created_at",
            "images",
            "prestataire",
        )
        read_only_fields = ("id", "user", "created_at", "images", "prestataire")


class ServiceWriteSerializer(serializers.ModelSerializer):
    """Création / mise à jour métadonnées (images gérées par la vue)."""

    class Meta:
        model = Service
        fields = (
            "name",
            "description",
            "price",
            "category",
            "city",
            "is_active",
        )

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Le prix ne peut pas être négatif.")
        return value


def validate_image_files(files: list) -> list:
    if len(files) < MIN_IMAGES:
        raise serializers.ValidationError(
            {"images": f"Au moins {MIN_IMAGES} image(s) requise(s)."},
        )
    if len(files) > MAX_IMAGES:
        raise serializers.ValidationError(
            {"images": f"Maximum {MAX_IMAGES} images."},
        )
    return files


class PaymentSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id",
            "amount_total",
            "commission",
            "amount_prestataire",
            "status",
            "created_at",
        )
        read_only_fields = fields


class ServiceRequestSerializer(serializers.ModelSerializer):
    client = PrestataireSummarySerializer(read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_id_read = serializers.IntegerField(source="service_id", read_only=True)
    service_price = serializers.DecimalField(
        source="service.price",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )
    payment = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = (
            "id",
            "service",
            "service_id_read",
            "service_name",
            "service_price",
            "client",
            "description",
            "status",
            "created_at",
            "payment",
        )
        read_only_fields = (
            "id",
            "service",
            "service_id_read",
            "service_name",
            "service_price",
            "client",
            "description",
            "status",
            "created_at",
            "payment",
        )

    def get_payment(self, obj: ServiceRequest):
        try:
            p = obj.payment
        except ObjectDoesNotExist:
            return None
        return PaymentSummarySerializer(p, context=self.context).data


class ServiceRequestCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceRequest
        fields = ("service", "description")

    def validate_service(self, service: Service):
        if not service.is_active:
            raise serializers.ValidationError("Ce service n’est pas disponible.")
        user = self.context["request"].user
        if service.user_id == user.id:
            raise serializers.ValidationError("Vous ne pouvez pas demander votre propre service.")
        return service

    def create(self, validated_data):
        validated_data["client"] = self.context["request"].user
        return super().create(validated_data)


class ServiceRequestStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceRequest
        fields = ("status",)

    def validate_status(self, value):
        allowed = {c.value for c in ServiceRequest.Status}
        if value not in allowed:
            raise serializers.ValidationError("Statut invalide.")
        return value

    def update(self, instance, validated_data):
        new_status = validated_data.get("status", instance.status)
        current = instance.status

        if current == ServiceRequest.Status.PENDING:
            if new_status not in (
                ServiceRequest.Status.ACCEPTED,
                ServiceRequest.Status.REJECTED,
            ):
                raise serializers.ValidationError(
                    {"status": "Depuis « en attente », acceptez ou refusez la demande."},
                )
        elif current == ServiceRequest.Status.PAID:
            if new_status != ServiceRequest.Status.IN_PROGRESS:
                raise serializers.ValidationError(
                    {
                        "status": (
                            "Une demande payée doit passer à « en cours » avant "
                            "d’être terminée."
                        ),
                    },
                )
        elif current == ServiceRequest.Status.IN_PROGRESS:
            if new_status != ServiceRequest.Status.COMPLETED:
                raise serializers.ValidationError(
                    {"status": "Une demande en cours ne peut passer qu’à « terminée »."},
                )
        else:
            raise serializers.ValidationError(
                {"status": "Ce statut ne peut plus être modifié par le prestataire."},
            )

        return super().update(instance, validated_data)


class ReviewSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Review
        fields = (
            "id",
            "service",
            "user",
            "user_email",
            "rating",
            "comment",
            "created_at",
        )
        read_only_fields = ("id", "user", "user_email", "created_at")

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("La note doit être entre 1 et 5.")
        return value

    def validate(self, attrs):
        request = self.context.get("request")
        service = attrs.get("service") or (self.instance.service if self.instance else None)
        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError("Authentification requise.")
        if Review.objects.filter(service=service, user=request.user).exists():
            raise serializers.ValidationError(
                {"detail": "Vous avez déjà laissé un avis pour ce service."},
            )
        completed = ServiceRequest.objects.filter(
            service=service,
            client=request.user,
            status=ServiceRequest.Status.COMPLETED,
        ).exists()
        if not completed:
            raise serializers.ValidationError(
                {
                    "detail": (
                        "Vous ne pouvez noter qu’après une prestation terminée "
                        "(demande au statut terminé)."
                    ),
                },
            )
        return attrs

    def create(self, validated_data):
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)


class PaySimulationSerializer(serializers.Serializer):
    service_request_id = serializers.IntegerField(min_value=1)
    amount_total = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )


class PaymentReleaseSerializer(serializers.Serializer):
    payment_id = serializers.IntegerField(min_value=1)


class PaymentAdminSerializer(serializers.ModelSerializer):
    client_email = serializers.EmailField(source="client.email", read_only=True)
    prestataire_email = serializers.EmailField(source="prestataire.email", read_only=True)

    class Meta:
        model = Payment
        fields = (
            "id",
            "service_request",
            "client_email",
            "prestataire_email",
            "amount_total",
            "commission",
            "amount_prestataire",
            "status",
            "created_at",
        )
        read_only_fields = fields
