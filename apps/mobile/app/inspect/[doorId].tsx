import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  Image,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import {
  getChecklistForJurisdiction,
  getJurisdictionConfig,
  type Jurisdiction,
  type ChecklistItem,
} from "@pharos/shared";
import { authenticatedFetch } from "@/context/AuthContext";
import { useAuth } from "@/context/AuthContext";
import type { DoorRecord, CheckResultInput, InspectionPhoto } from "@/lib/types";

export default function InspectScreen() {
  const { doorId } = useLocalSearchParams<{ doorId: string }>();
  const { user } = useAuth();
  const [door, setDoor] = useState<DoorRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<Record<string, CheckResultInput>>({});
  const [photos, setPhotos] = useState<InspectionPhoto[]>([]);
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [startedAt] = useState(new Date().toISOString());
  const [showExample, setShowExample] = useState(false);

  const jurisdiction = (door?.building.jurisdiction ?? "england") as Jurisdiction;
  const checklist = getChecklistForJurisdiction(jurisdiction);
  const config = getJurisdictionConfig(jurisdiction);
  const currentItem: ChecklistItem | undefined = checklist[step];
  const isReviewStep = step >= checklist.length;

  useEffect(() => {
    async function load() {
      const res = await authenticatedFetch(`/api/doors/${doorId}`);
      if (res.ok) {
        const data = await res.json();
        setDoor(data.door);
      }
      setLoading(false);
    }
    load();
  }, [doorId]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        setLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy ?? undefined,
        });
      }
    })();
  }, []);

  const setResult = useCallback(
    (itemId: string, result: CheckResultInput["result"], itemNotes?: string) => {
      setResults((prev) => ({
        ...prev,
        [itemId]: { itemId, result, notes: itemNotes },
      }));
    },
    []
  );

  async function takePhoto(forItem?: string) {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Camera access is required for inspection photos.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0]?.base64) {
      const mime = result.assets[0].mimeType ?? "image/jpeg";
      setPhotos((prev) => [
        ...prev,
        {
          data: `data:${mime};base64,${result.assets[0].base64}`,
          caption: forItem ? `Check: ${forItem}` : "General",
          latitude: location?.latitude,
          longitude: location?.longitude,
          takenAt: new Date().toISOString(),
        },
      ]);
    }
  }

  async function submitInspection() {
    setSubmitting(true);

    const checkResults = checklist.map((item) =>
      results[item.id] ?? { itemId: item.id, result: "not_checked" as const }
    );

    const res = await authenticatedFetch("/api/inspections", {
      method: "POST",
      body: JSON.stringify({
        fireDoorId: doorId,
        jurisdiction,
        startedAt,
        completedAt: new Date().toISOString(),
        latitude: location?.latitude,
        longitude: location?.longitude,
        gpsAccuracy: location?.accuracy,
        notes,
        checkResults,
        photos,
      }),
    });

    setSubmitting(false);

    if (!res.ok) {
      Alert.alert("Error", "Failed to submit inspection. Please try again.");
      return;
    }

    const data = await res.json();
    Alert.alert(
      "Inspection complete",
      `Outcome: ${data.outcome?.toUpperCase()}\nNext inspection due: ${new Date(data.inspection.dueAt).toLocaleDateString("en-GB")}`,
      [{ text: "OK", onPress: () => router.replace("/home") }]
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#3b82f6" size="large" />
      </View>
    );
  }

  if (!door) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Door not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.doorHeader}>
        <Text style={styles.doorRef}>{door.doorRef}</Text>
        <Text style={styles.doorLoc}>{door.locationDescription}</Text>
        <Text style={styles.building}>{door.building.name}</Text>
        <View style={styles.jurisdictionBadge}>
          <Text style={styles.jurisdictionText}>
            {config.label} · {config.legislation}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>Inspector: {user?.name}</Text>
        {location && (
          <Text style={styles.metaText}>
            GPS: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
          </Text>
        )}
      </View>

      {!isReviewStep && currentItem && (
        <>
          <View style={styles.progress}>
            <Text style={styles.progressText}>
              Step {step + 1} of {checklist.length}
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[styles.progressFill, { width: `${((step + 1) / checklist.length) * 100}%` }]}
              />
            </View>
          </View>

          <View style={styles.checkCard}>
            <Text style={styles.category}>{currentItem.category}</Text>
            <Text style={styles.checkTitle}>{currentItem.title}</Text>
            <Text style={styles.checkDesc}>{currentItem.description}</Text>

            <TouchableOpacity onPress={() => setShowExample(!showExample)}>
              <Text style={styles.exampleLink}>
                {showExample ? "Hide guidance ▲" : "Show guidance & example ▼"}
              </Text>
            </TouchableOpacity>

            {showExample && (
              <View style={styles.guidanceBox}>
                <Text style={styles.guidanceText}>{currentItem.guidance}</Text>
                {currentItem.exampleImage && (
                  <Text style={styles.exampleNote}>
                    Example reference available in web portal: {currentItem.exampleImage}
                  </Text>
                )}
              </View>
            )}

            <View style={styles.resultButtons}>
              {(["pass", "fail", "na"] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[
                    styles.resultBtn,
                    results[currentItem.id]?.result === r && styles.resultBtnActive,
                    r === "pass" && results[currentItem.id]?.result === r && { backgroundColor: "#14532d" },
                    r === "fail" && results[currentItem.id]?.result === r && { backgroundColor: "#7f1d1d" },
                  ]}
                  onPress={() => setResult(currentItem.id, r)}
                >
                  <Text style={styles.resultBtnText}>{r.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.photoBtn} onPress={() => takePhoto(currentItem.title)}>
              <Text style={styles.photoBtnText}>📷 Take photo for this check</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.navRow}>
            {step > 0 && (
              <TouchableOpacity style={styles.navBtn} onPress={() => setStep(step - 1)}>
                <Text style={styles.navBtnText}>← Previous</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.navBtn, styles.navBtnPrimary, { flex: 1 }]}
              onPress={() => {
                if (!results[currentItem.id]) {
                  Alert.alert("Select a result", "Please mark this check as Pass, Fail, or N/A before continuing.");
                  return;
                }
                setStep(step + 1);
                setShowExample(false);
              }}
            >
              <Text style={[styles.navBtnText, { color: "#fff" }]}>
                {step === checklist.length - 1 ? "Review →" : "Next →"}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {isReviewStep && (
        <View style={styles.reviewSection}>
          <Text style={styles.reviewTitle}>Review & submit</Text>

          {checklist.map((item) => (
            <View key={item.id} style={styles.reviewItem}>
              <Text style={styles.reviewItemTitle}>{item.title}</Text>
              <Text
                style={[
                  styles.reviewResult,
                  results[item.id]?.result === "pass" && { color: "#86efac" },
                  results[item.id]?.result === "fail" && { color: "#fca5a5" },
                ]}
              >
                {(results[item.id]?.result ?? "not checked").toUpperCase()}
              </Text>
            </View>
          ))}

          <Text style={styles.label}>Additional notes</Text>
          <TextInput
            style={[styles.input, { height: 80, textAlignVertical: "top" }]}
            multiline
            placeholder="Any additional observations…"
            placeholderTextColor="#8b9cb3"
            value={notes}
            onChangeText={setNotes}
          />

          <Text style={styles.label}>Photos ({photos.length})</Text>
          <ScrollView horizontal style={{ marginBottom: 16 }}>
            {photos.map((p, i) => (
              <Image key={i} source={{ uri: p.data }} style={styles.thumb} />
            ))}
          </ScrollView>

          <TouchableOpacity style={styles.photoBtn} onPress={() => takePhoto()}>
            <Text style={styles.photoBtnText}>📷 Add general photo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={submitInspection}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Submit inspection</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.navBtn} onPress={() => setStep(checklist.length - 1)}>
            <Text style={styles.navBtnText}>← Back to checks</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1419" },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0f1419" },
  errorText: { color: "#fca5a5" },
  doorHeader: { marginBottom: 16 },
  doorRef: { fontSize: 24, fontWeight: "700", color: "#e8edf4" },
  doorLoc: { color: "#8b9cb3", marginTop: 4 },
  building: { color: "#8b9cb3", fontSize: 13 },
  jurisdictionBadge: {
    backgroundColor: "#1e3a5f",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  jurisdictionText: { color: "#93c5fd", fontSize: 12 },
  metaRow: { marginBottom: 16 },
  metaText: { color: "#8b9cb3", fontSize: 12, marginBottom: 2 },
  progress: { marginBottom: 16 },
  progressText: { color: "#8b9cb3", fontSize: 13, marginBottom: 6 },
  progressBar: { height: 4, backgroundColor: "#243044", borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: "#3b82f6", borderRadius: 2 },
  checkCard: {
    backgroundColor: "#1a2332",
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: "#2d3a4f",
    marginBottom: 16,
  },
  category: { color: "#3b82f6", fontSize: 12, fontWeight: "600", textTransform: "uppercase", marginBottom: 6 },
  checkTitle: { fontSize: 18, fontWeight: "600", color: "#e8edf4", marginBottom: 8 },
  checkDesc: { color: "#8b9cb3", lineHeight: 22, marginBottom: 12 },
  exampleLink: { color: "#3b82f6", marginBottom: 12 },
  guidanceBox: {
    backgroundColor: "#243044",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  guidanceText: { color: "#e8edf4", lineHeight: 22 },
  exampleNote: { color: "#8b9cb3", fontSize: 12, marginTop: 8 },
  resultButtons: { flexDirection: "row", gap: 10, marginBottom: 16 },
  resultBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#243044",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2d3a4f",
  },
  resultBtnActive: { borderColor: "#3b82f6" },
  resultBtnText: { color: "#e8edf4", fontWeight: "600" },
  photoBtn: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2d3a4f",
    alignItems: "center",
  },
  photoBtnText: { color: "#8b9cb3" },
  navRow: { flexDirection: "row", gap: 10 },
  navBtn: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2d3a4f",
    alignItems: "center",
  },
  navBtnPrimary: { backgroundColor: "#3b82f6", borderColor: "#3b82f6" },
  navBtnText: { color: "#8b9cb3", fontWeight: "600" },
  reviewSection: { marginTop: 8 },
  reviewTitle: { fontSize: 20, fontWeight: "700", color: "#e8edf4", marginBottom: 16 },
  reviewItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#2d3a4f",
  },
  reviewItemTitle: { color: "#e8edf4", flex: 1, marginRight: 12, fontSize: 14 },
  reviewResult: { color: "#8b9cb3", fontWeight: "600", fontSize: 13 },
  label: { color: "#8b9cb3", marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: "#243044",
    borderWidth: 1,
    borderColor: "#2d3a4f",
    borderRadius: 8,
    padding: 12,
    color: "#e8edf4",
  },
  thumb: { width: 80, height: 60, borderRadius: 6, marginRight: 8 },
  submitBtn: {
    backgroundColor: "#22c55e",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 12,
  },
  submitText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
