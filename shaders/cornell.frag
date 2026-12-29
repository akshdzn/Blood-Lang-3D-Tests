#version 460
#extension GL_EXT_ray_query : require

layout(set = 0, binding = 0) uniform accelerationStructureEXT topLevelAS;

layout(location = 0) in vec3 fragWorldPos;
layout(location = 1) in vec3 fragNormal;
layout(location = 2) in vec4 fragColor;

layout(location = 0) out vec4 outColor;

bool is_occluded(vec3 origin, vec3 dir, float maxDist) {
    rayQueryEXT rq;
    rayQueryInitializeEXT(
        rq,
        topLevelAS,
        gl_RayFlagsTerminateOnFirstHitEXT | gl_RayFlagsOpaqueEXT,
        0xFF,
        origin,
        0.002,
        dir,
        maxDist
    );
    while (rayQueryProceedEXT(rq)) {}
    return rayQueryGetIntersectionTypeEXT(rq, true) != gl_RayQueryCommittedIntersectionNoneEXT;
}

void main() {
    vec3 albedo = fragColor.rgb;
    float emissive = fragColor.a;

    // Ceiling area light emits pure warm white.
    if (emissive > 0.5) {
        outColor = vec4(albedo, 1.0);
        return;
    }

    vec3 N = normalize(fragNormal);
    vec3 P = fragWorldPos;
    vec3 rayOrigin = P + N * 0.003;

    // Area light from models/cornell-box.obj:
    // x in [-0.884011, 0.415989], y ~= 5.3189, z in [-3.567968, -2.517968]
    const vec3 lightCenter = vec3(-0.234011, 5.3189, -3.042968);
    const vec2 lightHalf = vec2(0.65, 0.525);
    const vec3 lightColor = vec3(1.0, 0.94, 0.86) * 16.5;
    const vec3 lightNormal = vec3(0.0, -1.0, 0.0);
    vec3 direct = vec3(0.0);

    // 4x4 stratified samples on the ceiling rectangle with hardware RT shadow rays.
    const int SAMPLES = 4;
    for (int ix = 0; ix < SAMPLES; ++ix) {
        for (int iz = 0; iz < SAMPLES; ++iz) {
            float u = ((float(ix) + 0.5) / float(SAMPLES)) * 2.0 - 1.0;
            float v = ((float(iz) + 0.5) / float(SAMPLES)) * 2.0 - 1.0;
            vec3 lp = lightCenter + vec3(u * lightHalf.x, 0.0, v * lightHalf.y);
            vec3 L = lp - P;
            float distSq = dot(L, L);
            float dist = sqrt(max(distSq, 0.0001));
            vec3 dir = L / dist;

            float ndl = max(dot(N, dir), 0.0);
            float ldn = max(dot(lightNormal, -dir), 0.0);
            if (ndl > 0.0 && ldn > 0.0) {
                float maxDist = max(dist - 0.01, 0.003);
                if (!is_occluded(rayOrigin, dir, maxDist)) {
                    float atten = 1.0 / max(distSq, 0.5);
                    direct += lightColor * ndl * ldn * atten;
                }
            }
        }
    }
    direct /= float(SAMPLES * SAMPLES);

    vec3 color = albedo * direct;

    // Reinhard tone mapping (swapchain is sRGB, so hardware encodes gamma).
    color = color / (color + vec3(1.0));
    outColor = vec4(color, 1.0);
}
