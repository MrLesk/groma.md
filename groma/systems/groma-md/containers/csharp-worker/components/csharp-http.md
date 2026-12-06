---
type: C4 Component
title: C# HTTP analysis
status: stable
tags:
  - scanning
groma:
  id: csharp-http
  parent: csharp-worker
  code:
    - scanner: csharp
      file: plugins/scanners/csharp/dotnet/HttpEvidence.cs
      symbol: HttpEvidence
    - scanner: csharp
      file: plugins/scanners/csharp/dotnet/HttpEndpoints.cs
      symbol: HttpEndpoints
    - scanner: csharp
      file: plugins/scanners/csharp/dotnet/HttpRequests.cs
      symbol: HttpRequests
    - scanner: csharp
      file: plugins/scanners/csharp/dotnet/HttpRoutes.cs
    - scanner: csharp
      file: plugins/scanners/csharp/dotnet/HttpSyntax.cs
      symbol: HttpSyntax
  color: violet
  icon: globe
description: Finds C# HTTP clients, routes and endpoints in the compilation
---

Recognizes supported C# HTTP clients, route registrations and endpoints. Resolves their source values and returns request and provider evidence with the compiler scan.
