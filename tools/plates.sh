python tools/register.py && python tools/plates.py && python -c "
import cv2,numpy as np
cv2.imwrite('shots/grade.jpg',np.vstack([cv2.imread(f'shots/grade-{n}.jpg') for n in ['home','E','S','W','lounge']]))"
