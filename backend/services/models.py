from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _


class Service(models.Model):
    """Prestation proposée par un prestataire vérifié."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="services",
        verbose_name=_("prestataire"),
    )
    name = models.CharField(_("nom"), max_length=200)
    description = models.TextField(_("description"))
    price = models.DecimalField(_("prix"), max_digits=12, decimal_places=2)
    category = models.CharField(_("catégorie"), max_length=120)
    city = models.CharField(_("ville"), max_length=120)
    is_active = models.BooleanField(_("actif"), default=True)
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = _("service")
        verbose_name_plural = _("services")

    def __str__(self) -> str:
        return self.name


class ServiceImage(models.Model):
    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="images",
        verbose_name=_("service"),
    )
    image = models.ImageField(_("image"), upload_to="services/%Y/%m/")

    class Meta:
        ordering = ["id"]
        verbose_name = _("image de service")
        verbose_name_plural = _("images de service")


class ServiceRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", _("En attente")
        ACCEPTED = "accepted", _("Acceptée")
        REJECTED = "rejected", _("Refusée")
        PAID = "paid", _("Payée")
        IN_PROGRESS = "in_progress", _("En cours")
        COMPLETED = "completed", _("Terminée")

    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="requests",
        verbose_name=_("service"),
    )
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="service_requests",
        verbose_name=_("client"),
    )
    description = models.TextField(_("description de la demande"))
    status = models.CharField(
        _("statut"),
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = _("demande de service")
        verbose_name_plural = _("demandes de service")

    def __str__(self) -> str:
        return f"{self.service_id} — {self.client_id} ({self.status})"


class Payment(models.Model):
    """Paiement simulé (aucune passerelle externe)."""

    class Status(models.TextChoices):
        PENDING = "pending", _("En attente de règlement")
        PAID = "paid", _("Payé")
        RELEASED = "released", _("Fonds libérés")

    service_request = models.OneToOneField(
        ServiceRequest,
        on_delete=models.CASCADE,
        related_name="payment",
        verbose_name=_("demande de service"),
    )
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="payments_made",
        verbose_name=_("client"),
    )
    prestataire = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="payments_received",
        verbose_name=_("prestataire"),
    )
    amount_total = models.DecimalField(_("montant total"), max_digits=12, decimal_places=2)
    commission = models.DecimalField(_("commission (2 %)"), max_digits=12, decimal_places=2)
    amount_prestataire = models.DecimalField(
        _("montant prestataire"),
        max_digits=12,
        decimal_places=2,
    )
    status = models.CharField(
        _("statut"),
        max_length=16,
        choices=Status.choices,
        default=Status.PENDING,
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = _("paiement")
        verbose_name_plural = _("paiements")

    def __str__(self) -> str:
        return f"Paiement #{self.pk} — {self.amount_total} ({self.status})"


class Review(models.Model):
    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="reviews",
        verbose_name=_("service"),
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="service_reviews",
        verbose_name=_("client"),
    )
    rating = models.PositiveSmallIntegerField(_("note"))
    comment = models.TextField(_("commentaire"), blank=True)
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = _("avis")
        verbose_name_plural = _("avis")
        constraints = [
            models.UniqueConstraint(
                fields=["service", "user"],
                name="unique_review_per_user_service",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.service_id} — {self.user_id} ({self.rating})"
