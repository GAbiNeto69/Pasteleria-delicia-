pluginManagement { repositories { google { content { includeGroupByRegex("com[.]android.*"); includeGroupByRegex("androidx.*"); includeGroupByRegex("com[.]google[.]testing.*") } }; mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google { content { includeGroupByRegex("com[.]android.*"); includeGroupByRegex("androidx.*"); includeGroupByRegex("com[.]google[.]testing.*") } }; mavenCentral() } }
rootProject.name="Delicia"
include(":app")
