from django.contrib import admin

from .models import FAQ, ContactMessage, SiteSettings

admin.site.register(ContactMessage)
admin.site.register(SiteSettings)
admin.site.register(FAQ)
