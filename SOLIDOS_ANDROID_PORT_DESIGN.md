# SolidOS Android Native Port - Design Document

## Executive Summary

**Difficulty Rating: HIGH (7-8/10)**

Porting SolidOS to Android native is a complex undertaking due to:
1. Deep browser/DOM dependencies in the existing codebase
2. No mature native Android RDF/Linked Data ecosystem
3. Complex authentication requirements (Solid OIDC)
4. Multi-layer architecture with tightly coupled components

---

## Table of Contents

1. [Source Analysis: SolidOS Architecture](#1-source-analysis-solidos-architecture)
2. [Technical Challenges](#2-technical-challenges)
3. [Porting Strategies](#3-porting-strategies)
4. [Recommended Approach](#4-recommended-approach)
5. [Component Mapping](#5-component-mapping)
6. [Implementation Phases](#6-implementation-phases)
7. [Risk Assessment](#7-risk-assessment)
8. [Alternative Considerations](#8-alternative-considerations)

---

## 1. Source Analysis: SolidOS Architecture

### 1.1 Repository Structure

SolidOS is a **monorepo** managed by Lerna (v3.22.1) comprising multiple interdependent packages:

```
solidos/
├── packages/
│   ├── rdflib.js          # Core RDF library (JS)
│   ├── solid-logic        # Business logic layer (TS 95.2%)
│   ├── solid-ui           # UI widgets/utilities
│   ├── solid-panes        # Modular UI panes
│   └── mashlib            # Data browser frontend
├── scripts/
├── lerna.json
└── package.json
```

### 1.2 Dependency Hierarchy

```
mashlib
  └── solid-panes
        └── solid-ui
              └── solid-logic
                    └── rdflib.js (peer dependency)
```

### 1.3 Technology Stack

| Layer | Technology | Android Equivalent |
|-------|------------|-------------------|
| Runtime | Node.js / Browser | Android Runtime (ART) |
| Language | TypeScript/JavaScript | Kotlin |
| UI Framework | DOM/HTML/CSS | Jetpack Compose / XML Views |
| Build | Webpack + Babel | Gradle + Kotlin Compiler |
| State | RDF Store (rdflib) | Room + Custom RDF Layer |
| HTTP | XMLHttpRequest/Fetch | OkHttp / Ktor |
| Auth | Solid OIDC (Browser) | AppAuth / Custom OIDC |

### 1.4 Core Libraries Analysis

#### rdflib.js
- **Function**: RDF data handling, SPARQL-like queries, Linked Data client
- **Formats**: RDF/XML, Turtle, N3 (r/w), RDFa, JSON-LD (read-only)
- **Dependencies**: XMLHTTPRequest, DOM APIs
- **Critical**: Real-time WebSocket sync, provenance tracking

#### solid-logic
- **Function**: Core business logic (auth, ACL, type indexes)
- **Exports**: `store`, `authn`, `authSession`, `ACL_LINK`
- **Distribution**: UMD + ESM bundles
- **Critical**: Singleton pattern (`solidLogicSingleton`)

#### solid-ui
- **Function**: UI widgets built on DOM
- **Testing**: Storybook-based component development
- **Critical**: Role-based pane loading, user preferences

#### solid-panes
- **Function**: Modular UI views for different data types
- **Pattern**: Pane registry, dynamic pane selection
- **Panes**: profile, chat, contacts, folder, issue, meeting, source

#### mashlib
- **Function**: Aggregates all above into single `mashlib.js`
- **Output**: Standalone HTML + compiled JS bundle
- **Critical**: "Databrowser hack" - server returns placeholder HTML

---

## 2. Technical Challenges

### 2.1 RDF Library Gap (CRITICAL)

**Problem**: No mature, actively maintained Android RDF library exists.

| Library | Status | Issues |
|---------|--------|--------|
| Androjena | Abandoned (~2012) | Based on Jena 2.6.2, Dalvik conflicts |
| jena-android | Experimental | Incomplete, javax.* namespace issues |
| kotlin-rdf | Experimental | Not released, Apache Jena wrapper |
| SWIP | Abandoned | GitLab archived |

**Impact**: Must either:
- Build custom RDF layer from scratch
- Port rdflib.js via React Native / WebView
- Use experimental libraries with significant work

### 2.2 Authentication Complexity

**Solid OIDC Requirements**:
- PKCE flow (mandatory for native apps per RFC 8252)
- External browser auth (not WebView)
- Custom URI schemes for redirect
- Session persistence

**Available Solution**: `solid-authn-react-native`
- Works with Expo
- Supports NSS and CSS servers
- **Limitation**: Not audited for security
- **Limitation**: Expo Go cannot auth with CSS

### 2.3 Browser/DOM Dependencies

SolidOS UI is **deeply coupled** to browser APIs:
- DOM manipulation throughout solid-ui
- CSS styling via Webpack loaders
- WebSocket for real-time updates
- Browser storage APIs (IndexedDB, localStorage)

### 2.4 Real-time Sync

The "live" feature uses WebSockets for:
- Cross-user screen synchronization
- Patch-based updates
- Requires CRDT-like conflict resolution

### 2.5 Offline-First Architecture

**Current SolidOS**: Not offline-first by design
- Requires network for most operations
- Limited local caching

**Android Expectation**: Offline capability expected
- Local storage required
- Sync when connected

---

## 3. Porting Strategies

### Strategy A: WebView Wrapper (Capacitor/Cordova)

```
┌─────────────────────────────────────┐
│         Android Shell               │
│  ┌───────────────────────────────┐  │
│  │        WebView                │  │
│  │  ┌─────────────────────────┐  │  │
│  │  │     mashlib.js          │  │  │
│  │  │   (unchanged)           │  │  │
│  │  └─────────────────────────┘  │  │
│  └───────────────────────────────┘  │
│  Native Plugins: Auth, Files, Push  │
└─────────────────────────────────────┘
```

**Pros**:
- Fastest path to deployment
- Reuses 100% existing code
- Automatic upstream updates

**Cons**:
- Performance limitations (especially older devices)
- White screen loading issues
- Not "truly native" UX
- Limited hardware access

**Effort**: LOW (2-4 weeks)

### Strategy B: React Native Hybrid

```
┌─────────────────────────────────────┐
│         React Native App            │
│  ┌─────────────────────────────────┐│
│  │    Native UI Shell (RN)         ││
│  │  ┌─────────────────────────┐    ││
│  │  │  WebView (mashlib.js)   │    ││
│  │  │  for Data Browser       │    ││
│  │  └─────────────────────────┘    ││
│  │  + Native Components for:        ││
│  │    - Navigation                  ││
│  │    - Auth (solid-authn-rn)       ││
│  │    - File picker                 ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

**Pros**:
- Better UX than pure WebView
- Auth library exists (`solid-authn-react-native`)
- Gradual native migration possible

**Cons**:
- Still depends on WebView for core
- React Native maintenance overhead
- Bridge performance for heavy operations

**Effort**: MEDIUM (2-3 months)

### Strategy C: Flutter Cross-Platform

```
┌─────────────────────────────────────┐
│           Flutter App               │
│  ┌─────────────────────────────────┐│
│  │      Dart UI Layer              ││
│  │  ┌─────────────────────────┐    ││
│  │  │   locorda (CRDT-RDF)    │    ││
│  │  │   (experimental)        │    ││
│  │  └─────────────────────────┘    ││
│  │  Custom RDF Parser/Serializer   ││
│  │  HTTP Client (dio)              ││
│  │  OIDC Auth (flutter_appauth)    ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

**Pros**:
- True cross-platform (iOS, Android, Web, Desktop)
- ANU Software Innovation Institute precedent
- Good offline-first support
- Modern reactive UI

**Cons**:
- `locorda` is experimental/paused
- Must build or port RDF layer
- Complete UI rewrite required

**Effort**: HIGH (4-6 months)

### Strategy D: Kotlin Native (Jetpack Compose)

```
┌─────────────────────────────────────┐
│      Kotlin Android App             │
│  ┌─────────────────────────────────┐│
│  │   Jetpack Compose UI            ││
│  │  ┌─────────────────────────┐    ││
│  │  │  Custom RDF Library     │    ││
│  │  │  (Kotlin from scratch)  │    ││
│  │  └─────────────────────────┘    ││
│  │  ┌─────────────────────────┐    ││
│  │  │  Solid Business Logic   │    ││
│  │  │  (port solid-logic)     │    ││
│  │  └─────────────────────────┘    ││
│  │  OkHttp + AppAuth + Room        ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

**Pros**:
- Best performance
- Full native UX
- Complete hardware access
- Modern Android architecture

**Cons**:
- Highest effort
- Must build RDF library
- No code reuse from SolidOS
- Android-only (no iOS)

**Effort**: VERY HIGH (6-12 months)

---

## 4. Recommended Approach

### Phased Hybrid Strategy (B → D)

**Phase 1**: React Native + WebView Core
**Phase 2**: Native module replacement
**Phase 3**: Full native migration (optional)

This balances time-to-market with long-term native goals.

---

## 5. Component Mapping

### 5.1 RDF Layer

| SolidOS (rdflib.js) | Android Native (Kotlin) |
|---------------------|-------------------------|
| `IndexedFormula` (store) | Custom `RdfStore` + Room |
| `parse()` | Custom Turtle/JSON-LD parser |
| `serialize()` | Custom serializers |
| `Fetcher` | OkHttp + RDF content negotiation |
| `UpdateManager` | Custom PATCH handler |
| `Statement` | `data class Triple` |
| `NamedNode`, `Literal` | Sealed class `RdfTerm` |

### 5.2 Authentication

| SolidOS | Android |
|---------|---------|
| `solid-client-authn-browser` | AppAuth-Android + Custom Solid handler |
| Browser redirect | Custom Tabs / Chrome Custom Tabs |
| Session storage | EncryptedSharedPreferences |

### 5.3 UI Components

| solid-ui Component | Jetpack Compose |
|--------------------|-----------------|
| DOM widgets | `@Composable` functions |
| CSS styles | Material 3 theming |
| Pane system | Navigation component + dynamic screens |
| Forms | Compose forms + state hoisting |

### 5.4 Data Layer

| SolidOS | Android |
|---------|---------|
| RDF Store (memory) | Room + custom RDF tables |
| IndexedDB cache | Room database |
| Fetch cache | OkHttp cache + Room |
| WebSocket | OkHttp WebSocket |

---

## 6. Implementation Phases

### Phase 1: MVP via WebView (Weeks 1-4)

```
Week 1-2: Project Setup
├── Create Android project with Capacitor
├── Configure WebView with mashlib.js
├── Implement custom URI scheme
└── Basic navigation shell

Week 3-4: Authentication
├── Integrate AppAuth for Solid OIDC
├── Handle redirects from WebView
├── Implement session persistence
└── Test with NSS and CSS servers
```

**Deliverable**: Working Solid data browser in WebView

### Phase 2: Native Shell (Weeks 5-12)

```
Week 5-8: Native Navigation & UI
├── Replace WebView chrome with native
├── Implement bottom navigation
├── Add native file picker integration
├── Implement share intents

Week 9-12: Native Auth Module
├── Full AppAuth implementation
├── Secure token storage
├── Session management
├── Background token refresh
```

**Deliverable**: Hybrid app with native shell

### Phase 3: RDF Foundation (Weeks 13-24)

```
Week 13-16: RDF Core
├── Implement RdfTerm types
├── Build Triple/Quad store
├── Create Turtle parser
├── Create JSON-LD parser

Week 17-20: Solid Protocol
├── Pod resource fetching
├── Content negotiation
├── ACL handling
├── Container management

Week 21-24: Integration
├── Replace WebView data layer calls
├── Implement offline caching
├── Add sync mechanism
└── Performance optimization
```

**Deliverable**: Native RDF layer

### Phase 4: Full Native UI (Weeks 25-40)

```
Week 25-32: Core Panes
├── Profile pane (Compose)
├── Folder browser (Compose)
├── File viewer (Compose)
├── Basic editing

Week 33-40: Advanced Features
├── Chat pane
├── Contacts pane
├── Real-time sync
└── Offline-first completion
```

**Deliverable**: Fully native Android app

---

## 7. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| RDF parser bugs | HIGH | HIGH | Extensive test suite, fuzzing |
| Auth edge cases | MEDIUM | HIGH | Follow RFC 8252 strictly |
| Performance issues | MEDIUM | MEDIUM | Profile early, optimize hot paths |
| Solid spec changes | LOW | MEDIUM | Abstract protocol layer |
| Offline sync conflicts | HIGH | MEDIUM | Implement proper CRDT |
| WebView security | MEDIUM | HIGH | CSP, careful JS bridge |

---

## 8. Alternative Considerations

### 8.1 PWA Instead of Native

**Pros**: Zero porting effort, automatic updates
**Cons**: Limited on iOS (storage deletion), no app store

### 8.2 Wait for Ecosystem

**Considerations**:
- `locorda` stabilization (Dart/Flutter)
- Solid community mobile initiatives
- Apache Jena Android modernization

### 8.3 Contribute Upstream

Instead of forking, contribute mobile-friendly abstractions to:
- rdflib.js (platform-agnostic core)
- solid-logic (abstract DOM dependencies)

---

## Appendix A: Key Dependencies (Native)

```kotlin
// build.gradle.kts
dependencies {
    // UI
    implementation("androidx.compose.ui:ui:1.6.0")
    implementation("androidx.compose.material3:material3:1.2.0")
    implementation("androidx.navigation:navigation-compose:2.7.6")

    // Network
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("io.ktor:ktor-client-android:2.3.7")

    // Auth
    implementation("net.openid:appauth:0.11.1")

    // Storage
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    // RDF (custom or experimental)
    // implementation("com.example:kotlin-rdf:0.1.0") // hypothetical

    // Serialization
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.6.2")
}
```

---

## Appendix B: RDF Store Schema (Room)

```kotlin
@Entity(tableName = "triples")
data class TripleEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "subject") val subject: String,
    @ColumnInfo(name = "predicate") val predicate: String,
    @ColumnInfo(name = "object") val obj: String,
    @ColumnInfo(name = "object_type") val objectType: String, // URI, LITERAL, BNODE
    @ColumnInfo(name = "datatype") val datatype: String?,
    @ColumnInfo(name = "language") val language: String?,
    @ColumnInfo(name = "graph") val graph: String,
    @ColumnInfo(name = "source_doc") val sourceDoc: String,
    @ColumnInfo(name = "fetched_at") val fetchedAt: Long
)

@Dao
interface TripleDao {
    @Query("SELECT * FROM triples WHERE graph = :graph")
    fun getByGraph(graph: String): List<TripleEntity>

    @Query("SELECT * FROM triples WHERE subject = :subject")
    fun getBySubject(subject: String): List<TripleEntity>

    @Query("SELECT * FROM triples WHERE subject = :s AND predicate = :p")
    fun match(s: String, p: String): List<TripleEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    fun insertAll(triples: List<TripleEntity>)

    @Query("DELETE FROM triples WHERE graph = :graph")
    fun deleteGraph(graph: String)
}
```

---

## Appendix C: Solid OIDC Flow (Android)

```kotlin
class SolidAuthManager(
    private val context: Context,
    private val authService: AuthorizationService
) {
    private val config = AuthorizationServiceConfiguration(
        Uri.parse("https://solidcommunity.net/authorize"),
        Uri.parse("https://solidcommunity.net/token")
    )

    fun login(issuer: String): Intent {
        val authRequest = AuthorizationRequest.Builder(
            config,
            "your-app-client-id",
            ResponseTypeValues.CODE,
            Uri.parse("com.yourapp://callback")
        )
            .setCodeVerifier(CodeVerifierUtil.generateRandomCodeVerifier())
            .setScopes("openid", "profile", "offline_access")
            .build()

        return authService.getAuthorizationRequestIntent(authRequest)
    }

    suspend fun handleCallback(intent: Intent): AuthState {
        val response = AuthorizationResponse.fromIntent(intent)
        val exception = AuthorizationException.fromIntent(intent)

        return if (response != null) {
            exchangeToken(response)
        } else {
            throw exception ?: Exception("Auth failed")
        }
    }
}
```

---

## Appendix D: Sources & References

### SolidOS
- [SolidOS GitHub](https://github.com/SolidOS/solidos)
- [SolidOS Documentation](https://solidos.solidcommunity.net/Team/docs/solidos.html)
- [mashlib GitHub](https://github.com/SolidOS/mashlib)
- [solid-logic GitHub](https://github.com/SolidOS/solid-logic)

### Solid Protocol
- [Solid Project](https://solidproject.org/)
- [Solid Apps Directory](https://solidproject.org/apps)
- [Solid Protocol Specification](https://solid.github.io/specification/protocol)

### Android RDF
- [Androjena](https://github.com/lencinhaus/androjena)
- [jena-android](https://github.com/sbrunk/jena-android)
- [kotlin-rdf](https://github.com/nicholashauschild/kotlin-rdf)
- [SWIP Project](https://swip.inrialpes.fr/)

### Authentication
- [solid-authn-react-native](https://github.com/o-development/solid-authn-react-native)
- [AppAuth Android](https://github.com/openid/AppAuth-Android)
- [RFC 8252 - OAuth for Native Apps](https://datatracker.ietf.org/doc/html/rfc8252)

### Cross-Platform
- [Capacitor](https://capacitorjs.com/)
- [locorda CRDT-RDF](https://github.com/locorda/locorda)
- [Solid Community AU (Flutter)](https://pods.solidcommunity.au/)

### RDF Libraries
- [rdflib.js](https://github.com/linkeddata/rdflib.js)
- [Apache Jena](https://jena.apache.org/)
- [RDF JavaScript Libraries](https://rdf.js.org/)

---

*Document Version: 1.0*
*Generated: 2025-01-08*
*For: SolidOS Android Native Port Feasibility Study*
