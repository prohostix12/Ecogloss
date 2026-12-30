from django.contrib import admin

from .models import FAQ, ContentFile, ContactMessage, SiteContent, SiteSettings

admin.site.register(ContactMessage)
admin.site.register(SiteSettings)
admin.site.register(FAQ)
admin.site.register(SiteContent)
admin.site.register(ContentFile)
