from django.db import models


class Role(models.Model):
    """Rôle métier (client, prestataire, admin). Un utilisateur peut en avoir plusieurs."""

    slug = models.SlugField(max_length=32, unique=True)
    name = models.CharField(max_length=64)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["slug"]
        verbose_name = "rôle"
        verbose_name_plural = "rôles"

    def __str__(self) -> str:
        return self.name
